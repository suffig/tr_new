// Die Zahlen fuer das Saison-Bild — reine Rechnung.
import { chronologisch, laengsteSerien } from './serien';
import { aggregatePlayers } from './playerIdentity';

const zahl = (x) => Number(x) || 0;

/** @returns {object|null} null, wenn es aus der Saison keine Einzelspiele gibt */
export function saisonBild(version, { matches, players, sds, transactions, abend }) {
  const inSaison = (l) => (l || []).filter((x) => (x.fifa_version || 'FC25') === version);
  const spiele = chronologisch(inSaison(matches));
  if (!spiele.length) return null;

  const r = {
    version, spiele: spiele.length, von: spiele[0].date, bis: spiele.at(-1).date,
    siege: { AEK: 0, Real: 0 }, remis: 0, tore: { AEK: 0, Real: 0 }, preisgeld: { AEK: 0, Real: 0 },
    hoechster: null, torreichstes: null,
  };
  for (const m of spiele) {
    const a = zahl(m.goalsa), b = zahl(m.goalsb);
    const sieger = a > b ? 'AEK' : b > a ? 'Real' : null;
    if (sieger) r.siege[sieger]++; else r.remis++;
    r.tore.AEK += a; r.tore.Real += b;
    r.preisgeld.AEK += zahl(m.prizeaek); r.preisgeld.Real += zahl(m.prizereal);
    const stand = `${a}:${b}`;
    if (sieger && Math.abs(a - b) > (r.hoechster?.abstand ?? 0)) r.hoechster = { abstand: Math.abs(a - b), stand, sieger };
    if (a + b > (r.torreichstes?.tore ?? 0)) r.torreichstes = { tore: a + b, stand };
  }

  const serien = laengsteSerien(spiele);
  const seite = zahl(serien.AEK?.laenge) === zahl(serien.Real?.laenge) ? null
    : zahl(serien.AEK?.laenge) > zahl(serien.Real?.laenge) ? 'AEK' : 'Real';
  r.serie = { laenge: Math.max(zahl(serien.AEK?.laenge), zahl(serien.Real?.laenge)), seite };

  const bester = aggregatePlayers(inSaison(players)).sort((x, y) => y.goals - x.goals)[0];
  r.torjaeger = bester?.goals > 0 ? { name: bester.name, anzahl: bester.goals } : null;

  const jeName = {};
  for (const z of inSaison(sds)) jeName[z.name] = (jeName[z.name] || 0) + zahl(z.count);
  const [name, anzahl] = Object.entries(jeName).sort((x, y) => y[1] - x[1])[0] || [];
  r.sds = anzahl > 0 ? { name, anzahl } : null;

  // Was jeder in dieser Saison an Echtgeld verspielt hat. Beim Verrechnen sinkt
  // stattdessen die Schuld des Siegers — auch das hat der Verlierer bezahlt.
  r.echtgeld = { AEK: 0, Real: 0 };
  for (const t of inSaison(transactions)) {
    if (!(t.team in r.echtgeld)) continue;
    if (t.type === 'Echtgeld-Ausgleich') r.echtgeld[t.team] += zahl(t.amount);
    if (t.type === 'Echtgeld-Ausgleich (getilgt)') r.echtgeld[t.team === 'AEK' ? 'Real' : 'AEK'] -= zahl(t.amount);
  }

  const getrunken = (arten) => {
    const je = { AEK: 0, Real: 0 };
    for (const e of inSaison(abend)) {
      if (arten.includes(e.art)) je[e.person === 'alexander' ? 'AEK' : 'Real'] += zahl(e.menge);
    }
    return je;
  };
  r.bier = getrunken(['bier']);
  r.schnaps = getrunken(['schnaps', 'shot20', 'shot40']);
  return r;
}
