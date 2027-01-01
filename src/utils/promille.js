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
const DICHTE = 0.789; // g je ml Alkohol

/** Was angenommen wird, wenn am Eintrag nichts steht (alles vor Januar 2027). */
export const GLAS_VORGABE = {
  bier: { ml: 500, prozent: 5 },
  shot20: { ml: 20, prozent: 20 },
  shot40: { ml: 20, prozent: 40 },
  schnaps: { ml: 20, prozent: 40 },
};

/** Groesse und Staerke eines Eintrags. */
export const glasVon = (e) => ({
  ml: e.info?.ml ?? GLAS_VORGABE[e.art].ml,
  prozent: e.info?.prozent ?? GLAS_VORGABE[e.art].prozent,
});
const gramm = (e) => { const g = glasVon(e); return g.ml * (g.prozent / 100) * DICHTE; };

const zeit = (e) => new Date(e.ts).getTime();
/** Nur was in die Rechnung eingeht, in der Reihenfolge des Trinkens. */
export const getraenke = (ereignisse) => ereignisse
  .filter((e) => GLAS_VORGABE[e.art] && Number.isFinite(zeit(e)))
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
    stand += gramm(e) / (VERTEILUNG * gewicht);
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

/** Der hoechste Stand einer Person. Er liegt immer direkt nach einem Getraenk. */
export const hoechstwert = (ereignisse, person, gewicht) => Math.max(0,
  ...getraenke(ereignisse).filter((e) => e.person === person).map((e) => promille(ereignisse, person, gewicht, zeit(e))));
