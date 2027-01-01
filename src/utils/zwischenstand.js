/**
 * Der letzte bekannte Datenstand, fuer den Fall ohne Netz.
 *
 * Nur zum ANZEIGEN, nie zum Rechnen: gelesen wird er allein von
 * useSupabaseQuery. Was Kontostaende fortschreibt, geht ueber supabaseDb und
 * bekommt bei einem Ausfall einen Fehler.
 *
 * Cache-API statt localStorage: dort teilen sich schon Entwuerfe und das
 * Abendprotokoll die knappen 5 MB.
 */
const NAME = 'fusta-zwischenstand-v1';
const da = () => typeof caches !== 'undefined';
const url = (schluessel) => `/__zwischenstand/${encodeURIComponent(schluessel)}`;

export async function merkeZwischenstand(schluessel, daten) {
  if (!da()) return;
  try {
    const c = await caches.open(NAME);
    await c.put(url(schluessel), new Response(JSON.stringify({ ts: Date.now(), daten })));
  } catch { /* voll oder privat — dann eben ohne */ }
}

/** @returns {Promise<{ts: number, daten: Array}|null>} */
export async function holeZwischenstand(schluessel) {
  if (!da()) return null;
  try {
    const r = await (await caches.open(NAME)).match(url(schluessel));
    return r ? await r.json() : null;
  } catch { return null; }
}

/** Beim Abmelden: der Naechste an diesem Geraet soll nichts vorfinden. */
export async function leereZwischenstand() {
  if (!da()) return;
  try { await caches.delete(NAME); } catch { /* egal */ }
}

/* --------------------------------------------------------------------------
   Welche Abfragen stehen gerade auf einem alten Stand?
   -------------------------------------------------------------------------- */

const ausfaelle = new Map(); // Abfrage -> Zeitpunkt des gezeigten Stands (oder null)
const zuhoerer = new Set();
let bild = null;

function melde() {
  const staende = [...ausfaelle.values()];
  bild = staende.length
    ? { anzahl: staende.length, ts: staende.includes(null) ? null : Math.min(...staende) }
    : null;
  zuhoerer.forEach((fn) => fn());
}

export function meldeAusfall(id, ts = null) { ausfaelle.set(id, ts); melde(); }
export function meldeErfolg(id) { if (ausfaelle.delete(id)) melde(); }
export const ausfallStand = () => bild;
export function beobachteAusfall(fn) { zuhoerer.add(fn); return () => zuhoerer.delete(fn); }
