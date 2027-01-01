import { FC26_TEAMS } from '../constants/fc26Teams';
import { supabaseDb } from './supabase';

// Der Team-Katalog fuers Duell. Drei Schichten, die spaetere gewinnt:
//   1. die mitgelieferte Liste (fc26Teams.js)
//   2. der gemeinsame Stand aus `fc26_team_catalog` (Kopie im localStorage)
//   3. eigene Aenderungen dieses Geraets
// Schicht 2 wurde frueher nur geschrieben und nie gelesen: ein neues Team oder
// eine Sterne-Korrektur kam auf dem anderen Handy nie an.
const OVERRIDES_KEY = 'fc26CatalogOverrides_v1';
const DB_KEY = 'fc26CatalogDb_v1';
/** Feuert nach jeder Aenderung, siehe useKatalog. */
export const KATALOG_EVENT = 'teamKatalogGeaendert';

/** Alle Sterne-Stufen, beste zuerst. */
export const STERNE_STUFEN = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];
export const fmtSterne = (r) => (r == null ? '—' : r.toFixed(1).replace('.', ','));

const klein = (n) => String(n || '').trim().toLowerCase();

function lies(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

function loadOverrides() {
  const p = lies(OVERRIDES_KEY);
  return {
    edits: p?.edits && typeof p.edits === 'object' ? p.edits : {},   // { name: rating|null }
    added: Array.isArray(p?.added) ? p.added : [],                    // [{name, rating, women, national}]
    removed: Array.isArray(p?.removed) ? p.removed : [],              // [name]
    offen: Array.isArray(p?.offen) ? p.offen : [],                    // [name] noch nicht in der Datenbank
  };
}

function saveOverrides(o) {
  try { localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(KATALOG_EVENT));
}

/** Alle Schichten zusammen, nach Sternen und dann nach Name sortiert. */
export function getCatalog() {
  const o = loadOverrides();
  const dbZeilen = lies(DB_KEY);
  const map = new Map();
  FC26_TEAMS.forEach((t) => map.set(klein(t.name), { ...t }));
  [...(Array.isArray(dbZeilen) ? dbZeilen : []), ...o.added].forEach((t) => {
    // Der Name bleibt, wie er zuerst dastand: an ihm haengen die Ziehungen.
    const name = map.get(klein(t.name))?.name || t.name;
    map.set(klein(t.name), { name, rating: t.rating ?? null, women: !!t.women, national: !!t.national });
  });
  Object.entries(o.edits).forEach(([name, rating]) => {
    const t = map.get(klein(name));
    if (t) t.rating = rating;
  });
  o.removed.forEach((n) => map.delete(klein(n)));
  return [...map.values()].sort((a, b) => {
    const ra = a.rating == null ? -1 : a.rating;
    const rb = b.rating == null ? -1 : b.rating;
    if (rb !== ra) return rb - ra;
    return a.name.localeCompare(b.name, 'de');
  });
}

/**
 * Den gemeinsamen Stand holen. Was hier noch nicht hochgeladen werden konnte,
 * geht vorher hoch. Danach gilt fuer jedes Team, das die Datenbank kennt, ihr
 * Wert, sonst wuerde eine alte oertliche Korrektur die neuere des anderen
 * verdecken.
 */
export async function holeKatalog() {
  for (const name of loadOverrides().offen) {
    const t = getCatalog().find((x) => klein(x.name) === klein(name));
    if (t) await sichere(t);
  }
  const stand = geschrieben;
  const { data, error } = await supabaseDb.select('fc26_team_catalog', '*', { skipFifaFilter: true });
  // Waehrend des Holens wurde etwas geaendert: das Geholte ist schon alt.
  if (stand !== geschrieben) return;
  if (error || !Array.isArray(data) || !data.length) return;
  const zeilen = data.filter((z) => z?.name).map((z) => ({
    name: z.name,
    rating: z.rating == null ? null : Number(z.rating),
    women: !!z.is_women,
    national: !!z.is_national,
  }));
  const inDb = new Set(zeilen.map((z) => klein(z.name)));
  const o = loadOverrides();
  const offen = new Set(o.offen.map(klein));
  const behalten = (n) => offen.has(klein(n)) || !inDb.has(klein(n));
  o.added = o.added.filter((t) => behalten(t.name));
  o.edits = Object.fromEntries(Object.entries(o.edits).filter(([n]) => behalten(n)));
  try { localStorage.setItem(DB_KEY, JSON.stringify(zeilen)); } catch { return; }
  saveOverrides(o);
}

/** Zaehlt Schreibvorgaenge, damit holeKatalog keinen aelteren Stand darueberlegt. */
let geschrieben = 0;

/** Hochladen. Bis die Datenbank zugesagt hat, steht das Team in `offen`. */
async function sichere(team) {
  const ohne = (o) => o.offen.filter((n) => klein(n) !== klein(team.name));
  geschrieben += 1;
  const vorher = loadOverrides();
  saveOverrides({ ...vorher, offen: [...ohne(vorher), team.name] });
  const erg = await dbUpsertTeam(team);
  if (erg.ok) {
    const o = loadOverrides();
    saveOverrides({ ...o, offen: ohne(o) });
  }
  return erg;
}

/**
 * Ein Team in die Datenbank schreiben.
 *
 * Gibt zurueck, OB es geklappt hat. Vorher stand hier ein stummes
 * `catch { /* offline / demo *\/ }` — die Aenderung landete dann nur im
 * localStorage, waehrend die App "gespeichert" meldete. Beim naechsten Geraet
 * oder nach dem Leeren des Browsers waere sie weg gewesen, ohne dass irgendwo
 * ein Hinweis darauf stand.
 *
 * Der Fehler wird NICHT geworfen: die lokale Aenderung ist bereits gemacht und
 * soll auch bestehen bleiben, wenn ihr gerade offline seid. Nur sagen muss man
 * es.
 */
async function dbUpsertTeam(team) {
  try {
    const res = await supabaseDb.select('fc26_team_catalog', '*', { eq: { name: team.name }, skipFifaFilter: true });
    if (res?.error) throw res.error;
    const existing = (res?.data || [])[0];
    const payload = {
      name: team.name,
      rating: team.rating ?? null,
      is_women: !!team.women,
      is_national: !!team.national,
    };
    const { error } = existing
      ? await supabaseDb.update('fc26_team_catalog', payload, existing.id)
      : await supabaseDb.insert('fc26_team_catalog', payload);
    if (error) throw error;
    return { ok: true, fehler: null };
  } catch (fehler) {
    return { ok: false, fehler };
  }
}

/**
 * Sterne setzen. Lokal sofort, in der Datenbank asynchron.
 *
 * Gibt das Ergebnis der Datenbankbuchung zurueck, damit der Aufrufer nicht
 * "gespeichert" meldet, wenn nur der localStorage beschrieben wurde.
 */
export function setRating(name, rating) {
  const o = loadOverrides();
  o.edits[name] = rating;
  saveOverrides(o);
  const t = getCatalog().find((x) => x.name === name);
  return t ? sichere(t) : Promise.resolve({ ok: false, fehler: new Error('Team nicht im Katalog') });
}

/**
 * Ein Team anlegen (oder, wenn es den Namen schon gibt, dessen Sterne setzen).
 *
 * Gibt dasselbe zurueck wie setRating: ein Versprechen auf
 * { ok, fehler, angelegt, name }. Vorher gab die Funktion synchron `true`
 * zurueck und liess das Ergebnis von dbUpsertTeam fallen — der Aufrufer
 * konnte also nur "hat geklappt" melden, auch wenn nichts in der Datenbank
 * ankam. Dasselbe Muster, das bei den Vereinswappen zu einer Aenderung
 * fuehrte, die nach dem naechsten Start wieder weg war.
 *
 * `ok: false` ohne `fehler` heisst: der Name war leer. Das ist kein
 * Datenbankproblem und soll auch nicht so gemeldet werden.
 */
export function addTeam({ name, rating = null, women = false, national = false }) {
  const clean = (name || '').trim();
  if (!clean) return Promise.resolve({ ok: false, fehler: null, leer: true });
  const o = loadOverrides();
  o.removed = o.removed.filter((n) => klein(n) !== klein(clean));
  saveOverrides(o);
  const da = getCatalog().find((t) => klein(t.name) === klein(clean));
  if (da) o.edits[da.name] = rating;
  else o.added.push({ name: clean, rating, women, national });
  saveOverrides(o);
  const team = da ? { ...da, rating } : { name: clean, rating, women, national };
  return sichere(team).then((e) => ({ ...e, angelegt: !da, name: team.name, team }));
}

export function removeTeam(name) {
  const o = loadOverrides();
  o.added = o.added.filter((t) => t.name.toLowerCase() !== name.toLowerCase());
  if (!o.removed.some((n) => n.toLowerCase() === name.toLowerCase())) o.removed.push(name);
  delete o.edits[name];
  o.offen = o.offen.filter((n) => klein(n) !== klein(name));
  saveOverrides(o);
  (async () => {
    try {
      const res = await supabaseDb.select('fc26_team_catalog', '*', { eq: { name }, skipFifaFilter: true });
      const existing = (res?.data || [])[0];
      if (existing) await supabaseDb.delete('fc26_team_catalog', existing.id);
    } catch { /* offline / demo */ }
  })();
}
