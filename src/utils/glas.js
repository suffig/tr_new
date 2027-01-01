import { GLAS_VORGABE } from './promille';

/**
 * Welches Glas gerade auf dem Tisch steht.
 *
 * Die Wahl gilt fuer dieses Geraet und nur fuer neue Eintraege: Menge und
 * Staerke werden beim Tippen an den Eintrag geschrieben. So rechnen beide
 * Handys mit demselben Glas, und eine spaetere Umstellung aendert den
 * bisherigen Abend nicht.
 */
const SPEICHER = 'fusta_glas_v1';

export const GLAS_START = { bier: GLAS_VORGABE.bier, schnaps: GLAS_VORGABE.schnaps };
export const GRENZEN = { bier: { ml: [50, 2000], prozent: [0, 20] }, schnaps: { ml: [5, 200], prozent: [5, 80] } };

const imRahmen = (wert, [von, bis], ersatz) => (Number.isFinite(wert) && wert >= von && wert <= bis ? wert : ersatz);

export function ladeGlas() {
  let roh = null;
  try { roh = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); } catch { /* Vorgabe */ }
  return Object.fromEntries(Object.entries(GLAS_START).map(([art, start]) => [art, {
    ml: imRahmen(roh?.[art]?.ml, GRENZEN[art].ml, start.ml),
    prozent: imRahmen(roh?.[art]?.prozent, GRENZEN[art].prozent, start.prozent),
  }]));
}

export function merkeGlas(glas) {
  try { localStorage.setItem(SPEICHER, JSON.stringify(glas)); } catch { /* gilt dann bis zum Schliessen */ }
}

/** Was an einen neuen Eintrag dieser Art geschrieben wird, oder null. */
export function glasFuer(art) {
  const { bier, schnaps } = ladeGlas();
  if (art === 'bier') return bier;
  if (art === 'schnaps') return schnaps;
  // Die Shot-Knoepfe nennen ihre Staerke selbst, nur die Groesse ist waehlbar.
  if (art === 'shot20' || art === 'shot40') return { ml: schnaps.ml, prozent: GLAS_VORGABE[art].prozent };
  return null;
}

const mitKomma = (n, stellen) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: stellen });
/** „0,33 l" ab 100 ml, darunter „4 cl". */
export const menge = (ml) => (ml >= 100 ? `${mitKomma(ml / 1000, 2)} l` : `${mitKomma(ml / 10, 1)} cl`);
export const staerke = (p) => `${mitKomma(p, 1)} %`;
export const glasText = (g) => `${menge(g.ml)} · ${staerke(g.prozent)}`;
