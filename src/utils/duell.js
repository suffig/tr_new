import { LEGACY_SAISONS, siegeGesamt } from './legacySaison';
import { chronoAsc, chronoDesc } from './matchChronology';

// goalslist entries are either a plain name string or { player_id, player, count }
function parseGoals(raw) {
  try {
    if (typeof raw === 'string') return JSON.parse(raw) || [];
    if (Array.isArray(raw)) return raw;
  } catch { /* ignore */ }
  return [];
}

export function computeDuel(matches, resolveName) {
  const list = matches || [];
  let aekW = 0, realW = 0, draws = 0, aekG = 0, realG = 0, prizeA = 0, prizeR = 0;
  let biggest = { margin: -1 };
  const scorers = {};

  for (const x of list) {
    const a = x.goalsa || 0, b = x.goalsb || 0;
    aekG += a; realG += b;
    prizeA += x.prizeaek || 0; prizeR += x.prizereal || 0;
    if (a > b) aekW++; else if (b > a) realW++; else draws++;

    const margin = Math.abs(a - b);
    if (margin > biggest.margin && a !== b) {
      biggest = { margin, winner: a > b ? 'AEK' : 'Real', score: `${a}:${b}`, date: x.date };
    }

    for (const [raw] of [[x.goalslista], [x.goalslistb]]) {
      for (const g of parseGoals(raw)) {
        const isObj = typeof g === 'object' && g !== null;
        const name = resolveName(isObj ? (g.player ?? g.player_id) : g);
        const cnt = isObj ? (g.count || 1) : 1;
        if (name && !String(name).startsWith('Eigentore')) scorers[name] = (scorers[name] || 0) + cnt;
      }
    }
  }

  // Order newest-first for streak & form (fall back to date if no id)
  const ordered = [...list].sort(chronoDesc);

  let streak = null, who = null, len = 0;
  for (const x of ordered) {
    const a = x.goalsa || 0, b = x.goalsb || 0;
    if (a === b) break;
    const w = a > b ? 'AEK' : 'Real';
    if (who === null) { who = w; len = 1; } else if (w === who) len++; else break;
  }
  if (who && len >= 1) streak = { who, len };

  const last10 = ordered.slice(0, 10).map((x) => {
    const a = x.goalsa || 0, b = x.goalsb || 0;
    return a === b ? 'D' : (a > b ? 'AEK' : 'Real');
  });

  const topScorers = Object.entries(scorers)
    .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, goals]) => ({ name, goals }));
  const topScorer = topScorers[0] || null;

  // Per-season head-to-head split (oldest → newest).
  const bySeason = {};
  for (const x of list) {
    const v = x.fifa_version || 'FC25';
    const a = x.goalsa || 0, b = x.goalsb || 0;
    const s = bySeason[v] || (bySeason[v] = { aekW: 0, realW: 0, draws: 0, aekG: 0, realG: 0 });
    if (a > b) s.aekW++; else if (b > a) s.realW++; else s.draws++;
    s.aekG += a; s.realG += b;
  }
  // Nummer kommt spaeter aus saisonNummern() — hier nur die Reihenfolge.
  // Selbst nummerieren wuerde Saisons ohne Spiele (FC15) ueberspringen und
  // FC25 hier "Saison 1", in der Saisonansicht aber "Saison 2" nennen.
  const seasonH2H = Object.entries(bySeason)
    .sort((p, q) => (parseInt(String(p[0]).replace(/\D/g, ''), 10) || 0) - (parseInt(String(q[0]).replace(/\D/g, ''), 10) || 0))
    .map(([v, s]) => ({ version: v, ...s }));

  return { total: list.length, aekW, realW, draws, aekG, realG, prizeA, prizeR, biggest, streak, last10, topScorer, topScorers, seasonH2H };
}

/**
 * Bilanz ueber WIRKLICH alle Saisons.
 *
 * Der Kopf sagte "Über alle Saisons", rechnete aber nur mit `matches` — und
 * Einzelspiele gibt es nur aus FC25 und FC26. Die sieben Altsaisons steuern
 * ihre gezaehlten Bilanzen bei; ohne sie fehlten hier ueber 800 Spiele.
 *
 * Die Herkunft wird mitgefuehrt, weil beides nicht dasselbe ist: erfasste
 * Spiele lassen sich nachschlagen, gezaehlte nicht.
 */
export function gesamtBilanz(ausSpielen) {
  const g = {
    aekW: ausSpielen.aekW, realW: ausSpielen.realW, draws: ausSpielen.draws,
    total: ausSpielen.total, aekG: ausSpielen.aekG, realG: ausSpielen.realG,
    erfasst: ausSpielen.total, gezaehlt: 0,
    toreAus: ausSpielen.total > 0 ? 1 : 0, // Saisons, deren Tore mitzaehlen
    ohneBilanz: [],
  };
  for (const [version, info] of Object.entries(LEGACY_SAISONS)) {
    if (!info.bilanz) { g.ohneBilanz.push(version); continue; }
    const b = info.bilanz;
    g.aekW += siegeGesamt(b.AEK);
    g.realW += siegeGesamt(b.Real);
    g.draws += b.unentschieden || 0;
    g.total += b.spiele || 0;
    g.gezaehlt += b.spiele || 0;
    // Tore hat nicht jede Altsaison (FC16 zaehlte nur Siege).
    if (b.AEK?.tore != null && b.Real?.tore != null) {
      g.aekG += b.AEK.tore;
      g.realG += b.Real.tore;
      g.toreAus++;
    }
  }
  return g;
}

/**
 * Tore je Spiel — geteilt durch die Spiele der Saisons, deren Tore bekannt
 * sind. Sonst teilte man 6707 Tore durch 902 Spiele, obwohl aus FC15/FC16
 * keine Tore ueberliefert sind.
 */
export function toreJeSpiel(g) {
  const spieleMitToren = g.erfasst + Object.values(LEGACY_SAISONS)
    .filter((i) => i.bilanz?.AEK?.tore != null)
    .reduce((s, i) => s + (i.bilanz.spiele || 0), 0);
  return spieleMitToren ? (g.aekG + g.realG) / spieleMitToren : 0;
}

/** Haeufigste Endstaende — "wie geht ein Spiel zwischen euch typischerweise aus". */
export function haeufigsteErgebnisse(matches, grenze = 6) {
  const zaehler = new Map();
  for (const m of matches || []) {
    const a = m.goalsa || 0, b = m.goalsb || 0;
    const k = `${a}:${b}`;
    zaehler.set(k, (zaehler.get(k) || 0) + 1);
  }
  return [...zaehler.entries()]
    .map(([ergebnis, anzahl]) => {
      const [a, b] = ergebnis.split(':').map(Number);
      return { ergebnis, anzahl, sieger: a > b ? 'AEK' : b > a ? 'Real' : null };
    })
    .sort((x, y) => y.anzahl - x.anzahl || y.ergebnis.localeCompare(x.ergebnis))
    .slice(0, grenze);
}

/** Wie deutlich fallen Siege aus — volle Verteilung, nicht bei 3+ abgeschnitten. */
export function tordifferenzen(matches) {
  const zaehler = new Map();
  for (const m of matches || []) {
    const diff = Math.abs((m.goalsa || 0) - (m.goalsb || 0));
    if (diff === 0) continue;
    const e = zaehler.get(diff) || { aek: 0, real: 0 };
    if ((m.goalsa || 0) > (m.goalsb || 0)) e.aek++; else e.real++;
    zaehler.set(diff, e);
  }
  return [...zaehler.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([diff, e]) => ({ diff, ...e, gesamt: e.aek + e.real }));
}

/** Zu-Null-Siege und laengste Siegesserie je Person. */
export function serienUndZuNull(matches) {
  // chronoAsc ist ein Vergleicher, keine Sortierfunktion.
  const chrono = [...(matches || [])].sort(chronoAsc);
  const raus = {
    zuNull: { AEK: 0, Real: 0 },
    laengste: { AEK: 0, Real: 0 },
    abende: { AEK: 0, Real: 0, geteilt: 0 },
  };
  let lauf = null, laenge = 0;
  for (const m of chrono) {
    const a = m.goalsa || 0, b = m.goalsb || 0;
    if (a > b && b === 0) raus.zuNull.AEK++;
    if (b > a && a === 0) raus.zuNull.Real++;
    const sieger = a > b ? 'AEK' : b > a ? 'Real' : null;
    if (sieger && sieger === lauf) laenge++;
    else { lauf = sieger; laenge = sieger ? 1 : 0; }
    if (sieger && laenge > raus.laengste[sieger]) raus.laengste[sieger] = laenge;
  }
  // Abendbilanz: wer hat den Abend fuer sich entschieden, nicht nur Spiele.
  const proTag = {};
  for (const m of chrono) (proTag[String(m.date || '?')] ||= []).push(m);
  for (const spiele of Object.values(proTag)) {
    let a = 0, r = 0;
    for (const m of spiele) {
      if ((m.goalsa || 0) > (m.goalsb || 0)) a++;
      else if ((m.goalsb || 0) > (m.goalsa || 0)) r++;
    }
    if (a > r) raus.abende.AEK++; else if (r > a) raus.abende.Real++; else raus.abende.geteilt++;
  }
  return raus;
}

// "Abendform": win split by game number within an evening (same date, by id).
// Game 1 = sober, game 3+ = later in the evening — the beer curve, basically.
export function computeEvenings(matches) {
  const byDate = {};
  for (const m of (matches || [])) {
    const key = String(m.date || '?');
    (byDate[key] = byDate[key] || []).push(m);
  }
  // Jede Position einzeln — frueher wurde ab dem dritten Spiel alles in einen
  // Topf "3+" geworfen. Damit war die eigentliche Frage nicht zu beantworten:
  // wie weit traegt die Form ueber den Abend, und wo kippt sie.
  const buckets = new Map();
  for (const games of Object.values(byDate)) {
    games.sort((p, q) => (p.id || 0) - (q.id || 0));
    games.forEach((m, i) => {
      const pos = i + 1;
      const s = buckets.get(pos) || { aekW: 0, realW: 0, draws: 0 };
      const a = m.goalsa || 0, b = m.goalsb || 0;
      if (a > b) s.aekW++; else if (b > a) s.realW++; else s.draws++;
      buckets.set(pos, s);
    });
  }
  // Nur die ersten fuenf Positionen: laenger wird ein Abend selten, und die
  // Ausreisser danach (ein einzelnes sechstes Spiel) verzerren das Bild mehr,
  // als sie erklaeren.
  return [...buckets.entries()]
    .filter(([pos]) => pos <= 5)
    .sort((a, b) => a[0] - b[0])
    .map(([pos, s]) => ({ pos, label: `Spiel ${pos}`, ...s, games: s.aekW + s.realW + s.draws }))
    .filter((b) => b.games > 0);
}

// Sum goals per player within a single match (both goalslist formats).
function matchPlayerGoals(match, resolveName) {
  const tally = {};
  for (const raw of [match.goalslista, match.goalslistb]) {
    for (const g of parseGoals(raw)) {
      const isObj = typeof g === 'object' && g !== null;
      const name = resolveName(isObj ? (g.player ?? g.player_id) : g);
      const cnt = isObj ? (g.count || 1) : 1;
      if (name && !String(name).startsWith('Eigentore')) tally[name] = (tally[name] || 0) + cnt;
    }
  }
  return tally;
}

function fmtDay(s) {
  return s ? new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
}

// Derive achievements purely from match data (no backend).
export function computeAchievements(matches, resolveName, names) {
  const list = matches || [];
  const total = list.length;
  let totalPrize = 0;
  let bestHat = null;       // { player, goals, date }
  let bestKanter = null;    // { score, winner, margin, date }
  let cleanSheet = null;    // { score, winner, date }
  let torfabrik = null;     // { score, total, date }

  for (const x of list) {
    const a = x.goalsa || 0, b = x.goalsb || 0;
    // Nur GEWONNENE Preisgelder zählen (Verlierer-Preisgeld ist negativ und
    // würde die Summe sinnlos saldieren).
    totalPrize += Math.max(0, x.prizeaek || 0) + Math.max(0, x.prizereal || 0);

    const tally = matchPlayerGoals(x, resolveName);
    for (const [player, goals] of Object.entries(tally)) {
      if (goals >= 3 && (!bestHat || goals > bestHat.goals)) bestHat = { player, goals, date: x.date };
    }

    const margin = Math.abs(a - b);
    if (a !== b && margin >= 5 && (!bestKanter || margin > bestKanter.margin)) {
      bestKanter = { score: `${a}:${b}`, winner: a > b ? 'AEK' : 'Real', margin, date: x.date };
    }
    if (a !== b && Math.min(a, b) === 0 && !cleanSheet) {
      cleanSheet = { score: `${a}:${b}`, winner: a > b ? 'AEK' : 'Real', date: x.date };
    }
    if (a + b >= 8 && (!torfabrik || a + b > torfabrik.total)) {
      torfabrik = { score: `${a}:${b}`, total: a + b, date: x.date };
    }
  }

  // Longest historical win streak (chronological by id then date).
  const chrono = [...list].sort(chronoAsc);
  let maxStreak = { who: null, len: 0 }, curWho = null, curLen = 0;
  for (const x of chrono) {
    const a = x.goalsa || 0, b = x.goalsb || 0;
    if (a === b) { curWho = null; curLen = 0; continue; }
    const w = a > b ? 'AEK' : 'Real';
    if (w === curWho) curLen++; else { curWho = w; curLen = 1; }
    if (curLen > maxStreak.len) maxStreak = { who: w, len: curLen };
  }

  const who = (t) => (t === 'AEK' ? names.aek : names.real);

  return [
    {
      id: 'hattrick', title: 'Hattrick', icon: 'football', iconClass: 'text-system-green',
      desc: '3 Tore eines Spielers in einem Match',
      unlocked: !!bestHat,
      context: bestHat ? `${bestHat.player} · ${bestHat.goals} Tore · ${fmtDay(bestHat.date)}` : null,
    },
    {
      id: 'kanter', title: 'Kantersieg', icon: 'zap', iconClass: 'text-system-orange',
      desc: 'Sieg mit 5+ Toren Abstand',
      unlocked: !!bestKanter,
      context: bestKanter ? `${bestKanter.score} · ${who(bestKanter.winner)} · ${fmtDay(bestKanter.date)}` : null,
    },
    {
      id: 'cleansheet', title: 'Zu-Null-Sieg', icon: 'trophy', iconClass: 'text-system-blue',
      desc: 'Sieg ohne Gegentor',
      unlocked: !!cleanSheet,
      context: cleanSheet ? `${cleanSheet.score} · ${who(cleanSheet.winner)} · ${fmtDay(cleanSheet.date)}` : null,
    },
    {
      id: 'streak5', title: 'Dominanz', icon: 'zap', iconClass: 'text-system-red',
      desc: '5 Siege in Folge',
      unlocked: maxStreak.len >= 5,
      context: maxStreak.who ? `Rekord: ${maxStreak.len}× · ${who(maxStreak.who)}` : null,
      progress: { current: Math.min(maxStreak.len, 5), target: 5 },
    },
    {
      id: 'torfabrik', title: 'Torfabrik', icon: 'football', iconClass: 'text-system-orange',
      desc: 'Ein Match mit 8+ Toren',
      unlocked: !!torfabrik,
      context: torfabrik ? `${torfabrik.score} · ${torfabrik.total} Tore · ${fmtDay(torfabrik.date)}` : null,
    },
    {
      id: 'prize10m', title: 'Große Kasse', icon: 'euro', iconClass: 'text-system-green',
      desc: '10 Mio € Preisgeld gewonnen (gesamt)',
      unlocked: totalPrize >= 10000000,
      context: `${totalPrize.toLocaleString('de-DE')} € bisher`,
      progress: { current: Math.min(totalPrize, 10000000), target: 10000000 },
    },
    {
      id: 'games50', title: 'Halbes Hundert', icon: 'calendar', iconClass: 'text-system-blue',
      desc: '50 Spiele gespielt',
      unlocked: total >= 50,
      context: `${total} Spiele bisher`,
      progress: { current: Math.min(total, 50), target: 50 },
    },
    {
      id: 'games100', title: 'Jubiläum', icon: 'calendar', iconClass: 'text-system-purple',
      desc: '100 Spiele gespielt',
      unlocked: total >= 100,
      context: `${total} Spiele bisher`,
      progress: { current: Math.min(total, 100), target: 100 },
    },
  ];
}
