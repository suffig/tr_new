import { hoechstwert, promille } from './promille';
import { logischesDatum } from './abende';

/**
 * Wer spielt ab welchem Pegel schlechter?
 *
 * Gezaehlt werden nur Abende, an denen mindestens ein Getraenk eingetragen ist.
 * Ein Abend ganz ohne Eintrag war nicht unbedingt nuechtern.
 */
export const STUFEN = [
  { ab: 0, text: 'unter 0,3 ‰' },
  { ab: 0.3, text: '0,3 bis 0,8 ‰' },
  { ab: 0.8, text: '0,8 bis 1,5 ‰' },
  { ab: 1.5, text: 'ab 1,5 ‰' },
];
const SEITE = { alexander: ['goalsa', 'goalsb'], philip: ['goalsb', 'goalsa'] };

/**
 * @param {object[]} p.matches
 * @param {object[]} p.ereignisse Getraenke aller Abende
 * @param {{alexander: number, philip: number}} p.gewichte
 * @returns {{spiele: object[], genau: number}} je Spiel und Person Pegel und Ergebnis
 */
export function spieleMitPegel({ matches, ereignisse, gewichte }) {
  const jeAbend = new Map();
  for (const e of ereignisse) jeAbend.set(e.datum, [...(jeAbend.get(e.datum) || []), e]);

  const spiele = [];
  let genau = 0;
  for (const m of matches) {
    const datum = String(m.date || '').slice(0, 10);
    const getrunken = jeAbend.get(datum);
    if (!getrunken) continue;
    // Tage spaeter nachgetragen sagt die Uhrzeit nichts ueber das Spiel.
    const um = m.eingetragen_am && logischesDatum(m.eingetragen_am) === datum ? new Date(m.eingetragen_am).getTime() : null;
    if (um) genau += 1;
    const pegel = Object.fromEntries(Object.entries(gewichte).map(([p, kg]) => [p,
      um ? promille(getrunken, p, kg, um) : hoechstwert(getrunken, p, kg)]));
    for (const [person, [eigene, andere]] of Object.entries(SEITE)) {
      const tore = Number(m[eigene]) || 0, gegen = Number(m[andere]) || 0;
      spiele.push({ person, pegel: pegel[person], sieg: tore > gegen, tore, gegen });
    }
  }
  return { spiele, genau };
}

const quote = (l) => (l.length ? l.filter((s) => s.sieg).length / l.length : null);

/** Siegquote und Tore je Stufe, fuer eine Person. Leere Stufen fehlen. */
export function jeStufe(spiele, person) {
  const eigene = spiele.filter((s) => s.person === person);
  return STUFEN.map(({ ab, text }, i) => {
    const l = eigene.filter((s) => s.pegel >= ab && s.pegel < (STUFEN[i + 1]?.ab ?? Infinity));
    return { text, anzahl: l.length, quote: quote(l), tore: l.length ? l.reduce((n, s) => n + s.tore, 0) / l.length : null };
  }).filter((s) => s.anzahl > 0);
}

const MINDESTENS = 5;
const DEUTLICH = 0.1;

/**
 * Die Grenze mit dem groessten Unterschied in der Siegquote. Erst ab fuenf Spielen
 * auf beiden Seiten und zehn Prozentpunkten, alles darunter waere Zufall.
 * @returns {null | {ab: number, darunter: number, darueber: number}}
 */
export function kipppunkt(spiele, person) {
  const eigene = spiele.filter((s) => s.person === person);
  let bester = null;
  for (const { ab } of STUFEN.slice(1)) {
    const a = eigene.filter((s) => s.pegel < ab), b = eigene.filter((s) => s.pegel >= ab);
    if (a.length < MINDESTENS || b.length < MINDESTENS) continue;
    const k = { ab, darunter: quote(a), darueber: quote(b) };
    const abstand = Math.abs(k.darunter - k.darueber);
    if (abstand >= DEUTLICH && (!bester || abstand > Math.abs(bester.darunter - bester.darueber))) bester = k;
  }
  return bester;
}
