// Ein Spiel loeschen — und alles zuruecknehmen, was es ausgeloest hat.
import { wirkungDerBuchungen } from '../utils/spielBuchung';
import { getTeamDisplay } from '../constants/teams';
import { mitStapel } from '../utils/stapel';
import { lege } from '../utils/papierkorb';
import { verschiebeKonto } from './buchung';

const liste = (roh) => {
  try {
    const l = typeof roh === 'string' ? JSON.parse(roh) : roh;
    return Array.isArray(l) ? l : [];
  } catch { return []; }
};

/** Tore je Spieler. Aeltere Spiele kennen blosse Namen statt { player, count }. */
export function toreJeSpieler(roh) {
  const tore = {};
  for (const g of liste(roh)) {
    const name = typeof g === 'object' ? g?.player : g;
    // Eigentore sind keine Spielerstatistik.
    if (!name || String(name).startsWith('Eigentore_')) continue;
    tore[name] = (tore[name] || 0) + (typeof g === 'object' ? g.count || 1 : 1);
  }
  return tore;
}

/** Nimmt das Spiel im Stapel zurueck. Auch Bearbeiten faengt so an. */
export async function nimmSpielZurueck(s, match) {
  // Alles gehoert in die Saison DES SPIELS, nicht in die laufende.
  const saison = match.fifa_version || 'FC25';

  // --- Geld ---------------------------------------------------------------
  const buchungen = await s.lies('transactions', { match_id: match.id });
  // Ohne Preisgeld-Buchung (Altbestand) zaehlt, was am Spiel selbst steht.
  const ohneBuchung = [['AEK', match.prizeaek], ['Real', match.prizereal]]
    .filter(([team, preis]) => preis && !buchungen.some((t) => t.team === team && t.type === 'Preisgeld'))
    .map(([team, preis]) => ({ team, type: 'Preisgeld', amount: preis }));
  const wirkung = wirkungDerBuchungen([...buchungen, ...ohneBuchung]);
  buchungen.forEach((t) => s.loesche('transactions', t.id));
  for (const team of ['AEK', 'Real']) {
    await verschiebeKonto(s, team, { balance: -wirkung[team].balance, debt: -wirkung[team].debt }, saison);
  }

  // --- Tore und Spieler des Spiels ------------------------------------------
  // Nur Zeilen dieser Saison: derselbe Name kann in mehreren stehen. Fehlt er,
  // bleibt es dabei — lieber nichts tun als eine andere Saison verfaelschen.
  const spieler = await s.lies('players', { fifa_version: saison });
  const tore = { AEK: toreJeSpieler(match.goalslista), Real: toreJeSpieler(match.goalslistb) };
  for (const team of ['AEK', 'Real']) {
    for (const [name, anzahl] of Object.entries(tore[team])) {
      const p = spieler.find((x) => x.name === name && x.team === team);
      if (p) s.aendere('players', p.id, { goals: Math.max(0, (p.goals || 0) - anzahl) });
    }
  }
  const sds = match.manofthematch;
  if (sds) {
    const team = tore.AEK[sds] ? 'AEK' : tore.Real[sds] ? 'Real' : spieler.find((p) => p.name === sds)?.team;
    const [z] = team ? await s.lies('spieler_des_spiels', { name: sds, team, fifa_version: saison }) : [];
    if (z) s.aendere('spieler_des_spiels', z.id, { count: Math.max(0, (z.count || 0) - 1) });
  }

  s.loesche('matches', match.id);
}

/**
 * @param {number[]} [sperren] Sperren, die dieses Spiel abgesessen haben. Nur das
 *   Zurücknehmen direkt nach dem Eintragen kennt sie noch.
 * @returns {Promise<number|undefined>} id im Papierkorb, falls es einen gibt
 */
export async function deleteMatch(id, sperren = []) {
  const nr = Number(id);
  if (!Number.isInteger(nr) || nr <= 0) throw new Error(`Ungültige Spiel-ID: ${id}`);

  const { wert, ids, warnungen } = await mitStapel(async (s) => {
    const [match] = await s.lies('matches', { id: nr });
    if (!match) throw new Error('Das Spiel gibt es nicht mehr. Vielleicht wurde es schon gelöscht.');
    await nimmSpielZurueck(s, match);
    for (const sperre of sperren) {
      const [b] = await s.lies('bans', { id: sperre });
      if (b?.matchesserved > 0) s.aendere('bans', b.id, { matchesserved: b.matchesserved - 1 });
    }
    const v = match.fifa_version || 'FC25';
    return lege(s, {
      art: 'Spiel', saison: v,
      titel: `${getTeamDisplay('AEK', v)} ${match.goalsa || 0}:${match.goalsb || 0} ${getTeamDisplay('Real', v)}`
        + ` vom ${new Date(match.date).toLocaleDateString('de-DE')}`,
    });
  });
  try { window.dispatchEvent(new CustomEvent('fusta-refresh')); } catch { /* kein DOM */ }
  if (warnungen.length) throw new Error(`Nur teilweise gelöscht, bitte Kontostände prüfen. ${warnungen.join(' · ')}`);
  return ids[wert];
}
