import { supabaseDb } from '../supabase';

/* ===========================================================================
   Listen pflegen
   =========================================================================== */

/* ---------------------------------------------------------------------------
   Eigene Listeneinträge (db/29)

   Brauereien, Sorten und Länder existieren nur, solange ein Bier sie trägt.
   Wer einen Wert auf Vorrat anlegen will, braucht deshalb einen Ort dafür —
   das ist die jsonb-Spalte `eigene_listen` auf der Einstellungszeile.
   --------------------------------------------------------------------------- */

let eigeneListen = { brauerei: [], art: [], land: [] };

/** Die eigenen Listen aus der Datenbank holen und merken. */
export async function ladeEigeneListen() {
  try {
    const { data, error } = await supabaseDb.select('bierboerse_einstellungen', '*', { skipFifaFilter: true });
    if (error) throw error;
    let roh = (data || [])[0]?.eigene_listen;
    if (typeof roh === 'string') { try { roh = JSON.parse(roh); } catch { roh = null; } }
    eigeneListen = {
      brauerei: Array.isArray(roh?.brauerei) ? roh.brauerei : [],
      art: Array.isArray(roh?.art) ? roh.art : [],
      land: Array.isArray(roh?.land) ? roh.land : [],
    };
  } catch {
    // Migration noch nicht eingespielt: die Auswahl kommt dann eben nur aus
    // dem Katalog, alles andere bleibt bedienbar.
    eigeneListen = { brauerei: [], art: [], land: [] };
  }
  return eigeneListen;
}

/** Die gemerkten eigenen Werte eines Feldes. */
export const eigeneWerte = (feld) => eigeneListen[feld] || [];

/** Einen Wert auf Vorrat anlegen. */
export async function legeListenwertAn(feld, wert) {
  const sauber = String(wert || '').trim();
  if (!sauber) throw new Error('Der Eintrag darf nicht leer sein.');
  const vorhanden = (eigeneListen[feld] || []).some(
    (x) => String(x).toLowerCase() === sauber.toLowerCase());
  if (vorhanden) throw new Error(`„${sauber}" steht schon in der Liste.`);

  const neu = { ...eigeneListen, [feld]: [...(eigeneListen[feld] || []), sauber] };
  const { error } = await supabaseDb.update('bierboerse_einstellungen', { eigene_listen: neu }, 1);
  if (error) throw error;
  eigeneListen = neu;
}

/**
 * Einen eigenen Wert wieder entfernen.
 *
 * Das betrifft NUR den Vorrat. Biere, die den Wert tragen, behalten ihn —
 * dafür gibt es entferneFeldWert(), und das ist ein anderer Vorgang mit
 * anderen Folgen.
 */
export async function entferneListenwert(feld, wert) {
  const neu = {
    ...eigeneListen,
    [feld]: (eigeneListen[feld] || []).filter((x) => x !== wert),
  };
  const { error } = await supabaseDb.update('bierboerse_einstellungen', { eigene_listen: neu }, 1);
  if (error) throw error;
  eigeneListen = neu;
}

/** Die Felder, die sich als Liste pflegen lassen — Text in jeder Bierzeile. */
export const PFLEGE_FELDER = [
  { id: 'brauerei', label: 'Brauereien', einzahl: 'Brauerei' },
  { id: 'art', label: 'Sorten', einzahl: 'Sorte' },
  { id: 'land', label: 'Länder', einzahl: 'Land' },
];

/**
 * Welche Werte kommen wie oft vor?
 *
 * Die Zahl ist wichtig, bevor man etwas anfasst: „Augustiner (12 Biere)"
 * umzubenennen ist etwas anderes als „Augustiner Bräu (1 Bier)" — und meist
 * ist genau das der Tippfehler, den man zusammenführen will.
 */
export function feldWerte(katalog, feld) {
  const z = new Map();
  for (const b of katalog || []) {
    const w = b?.[feld];
    if (!w) continue;
    if (!z.has(w)) z.set(w, []);
    z.get(w).push(b);
  }
  return [...z.entries()]
    .map(([wert, biere]) => ({ wert, anzahl: biere.length, biere }))
    .sort((a, b) => b.anzahl - a.anzahl || String(a.wert).localeCompare(String(b.wert), 'de'));
}

/**
 * Einen Wert umbenennen — in ALLEN Bierzeilen, die ihn tragen.
 *
 * Ist der neue Name schon vergeben, ist das kein Fehler, sondern ein
 * ZUSAMMENFÜHREN: „Augustiner Bräu" auf „Augustiner" zu setzen ist genau der
 * Vorgang, der drei Schreibweisen auf eine bringt. Deshalb keine Warnung —
 * die Anzahl daneben sagt vorher, wie viele Biere betroffen sind.
 */
export async function benenneFeldUm(feld, alt, neu, katalog) {
  const sauber = String(neu || '').trim();
  if (!sauber) throw new Error('Der neue Name darf nicht leer sein.');
  if (sauber === alt) return { geaendert: 0 };

  const betroffen = (katalog || []).filter((b) => b?.[feld] === alt);
  let geaendert = 0;
  for (const b of betroffen) {
    const { error } = await supabaseDb.update('bier_katalog', { [feld]: sauber }, b.id);
    if (error) throw error;
    geaendert += 1;
  }
  return { geaendert };
}

/**
 * Einen Wert aus allen Bierzeilen entfernen.
 *
 * Das ist Datenverlust, kein Aufräumen: die Biere bleiben, nur ihre Brauerei
 * (oder Sorte, oder Land) ist danach leer. Der Aufrufer muss das so sagen und
 * nachfragen — hier wird nur ausgeführt.
 */
export async function entferneFeldWert(feld, wert, katalog) {
  const betroffen = (katalog || []).filter((b) => b?.[feld] === wert);
  let geleert = 0;
  for (const b of betroffen) {
    const { error } = await supabaseDb.update('bier_katalog', { [feld]: null }, b.id);
    if (error) throw error;
    geleert += 1;
  }
  return { geleert };
}
