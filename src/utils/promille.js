/**
 * Promille nach Widmark, aus den einzelnen Eintraegen mit ihrer Uhrzeit.
 *
 * Vorher: alles Getrunkene minus Abbau seit dem ersten Getraenk. Wer um 18 Uhr
 * eines trank und um Mitternacht das naechste, stand danach auf null, weil der
 * Abbau auch fuer die Stunden zaehlte, in denen laengst nichts mehr da war.
 */
const ABBAU_JE_STUNDE = 0.15;
const VERTEILUNG = 0.7;
const STUNDE = 3600000;
/** Gramm Alkohol: 0,5 l mit 5 %, 2 cl mit 20 % bzw. 40 %. */
const GRAMM = { bier: 500 * 0.05 * 0.789, shot20: 20 * 0.2 * 0.789, shot40: 20 * 0.4 * 0.789 };

const zeit = (e) => new Date(e.ts).getTime();
/** Nur was in die Rechnung eingeht, in der Reihenfolge des Trinkens. */
export const getraenke = (ereignisse) => ereignisse
  .filter((e) => GRAMM[e.art] && Number.isFinite(zeit(e)))
  .sort((a, b) => zeit(a) - zeit(b));

/** Beginn des Trinkens in Millisekunden, oder null. */
export const trinkbeginn = (ereignisse) => {
  const [erstes] = getraenke(ereignisse);
  return erstes ? zeit(erstes) : null;
};

/** Promille einer Person zu einem Zeitpunkt. */
export function promille(ereignisse, person, gewicht, um = Date.now()) {
  if (!gewicht) return 0;
  let stand = 0;
  let zuletzt = null;
  const baueAb = (bis) => { if (zuletzt != null) stand = Math.max(0, stand - ((bis - zuletzt) / STUNDE) * ABBAU_JE_STUNDE); };
  for (const e of getraenke(ereignisse)) {
    const t = zeit(e);
    if (e.person !== person || t > um) continue;
    baueAb(t);
    stand += GRAMM[e.art] / (VERTEILUNG * gewicht);
    zuletzt = t;
  }
  baueAb(um);
  return stand;
}

/** Wann der Stand bei null ist, wenn nichts mehr dazukommt. */
export const nuechternUm = (stand, um = Date.now()) => new Date(um + (stand / ABBAU_JE_STUNDE) * STUNDE);

/** Zeitpunkte fuer die Kurve: vom ersten Getraenk bis jetzt, gleichmaessig verteilt. */
export function zeitpunkte(ereignisse, jetzt = Date.now(), anzahl = 24) {
  const start = trinkbeginn(ereignisse);
  if (start == null || jetzt - start < 5 * 60000) return [];
  return Array.from({ length: anzahl }, (_, i) => start + ((jetzt - start) * i) / (anzahl - 1));
}
