import { supabase, supabaseDb, tabelleFehlt } from './supabase';

export const TABELLEN = [
  'matches', 'people', 'players', 'finances', 'transactions', 'bans', 'spieler_des_spiels', 'spieler_wechsel',
  'manager', 'fifa_versions', 'draft_sessions', 'draft_picks', 'team_pull_events', 'fc26_team_catalog',
  'abende', 'abend_ereignisse', 'bierboersen', 'bier_verkostungen', 'bier_katalog', 'bier_kategorien',
  'bierboerse_einstellungen', 'papierkorb',
];

/**
 * Alles aus der Datenbank, ueber alle Saisons, dazu was nur auf diesem Geraet
 * liegt. Wirft, sobald eine Tabelle nicht lesbar ist: eine halbe Sicherung,
 * die sich fuer eine ganze haelt, waere schlimmer als keine. Tabellen, die es
 * (noch) nicht gibt, stehen unter `fehlend`.
 */
export async function erstelleSicherung() {
  const tabellen = {};
  const fehlend = [];
  const ergebnisse = await Promise.all(TABELLEN.map(async (t) => [t, await supabaseDb.select(t, '*', { skipFifaFilter: true })]));
  for (const [t, { data, error }] of ergebnisse) {
    if (tabelleFehlt(error)) fehlend.push(t);
    else if (error) throw new Error(`${t}: ${error.message}`);
    else tabellen[t] = data;
  }
  // Nur die Schluessel der App. Die Anmeldung (sb-…) und die Push-Adresse
  // gehoeren nicht in eine Datei, die man weitergibt.
  const geraet = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (/^(fifa|fusta|fc26|alcohol)/.test(k) && !/push/.test(k)) geraet[k] = localStorage.getItem(k);
  }
  const zeilen = Object.values(tabellen).reduce((n, z) => n + z.length, 0);
  return { app: '90Proof', erstellt: new Date().toISOString(), zeilen, fehlend, tabellen, geraet };
}

/** Was zusammen gehoert, wird zusammen eingespielt: Spiele ohne ihr Geld ergaeben falsche Konten. */
export const GRUPPEN = [
  { id: 'spiele', titel: 'Spiele, Kader und Geld', tabellen: ['fifa_versions', 'people', 'players', 'matches', 'finances', 'transactions', 'bans', 'spieler_des_spiels', 'spieler_wechsel', 'draft_sessions', 'draft_picks', 'papierkorb'] },
  { id: 'duell', titel: 'Duell-Teams und Ziehungen', tabellen: ['fc26_team_catalog', 'team_pull_events'] },
  { id: 'abend', titel: 'Abende und Bier', tabellen: ['abende', 'abend_ereignisse', 'bier_kategorien', 'bier_katalog', 'bierboersen', 'bier_verkostungen', 'bierboerse_einstellungen'] },
  { id: 'personen', titel: 'Alter und Gewicht', tabellen: ['manager'] },
];

/** Inhalt einer Sicherungsdatei, geprueft. Wirft mit einem Satz fuer den Nutzer. */
export function liesSicherung(text) {
  let s;
  try { s = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt oder keine Sicherung.'); }
  const t = s?.tabellen;
  if (s?.app !== '90Proof' || !t || typeof t !== 'object') throw new Error('Das ist keine Sicherung aus dieser App.');
  for (const [name, zeilen] of Object.entries(t)) {
    if (!Array.isArray(zeilen) || zeilen.some((z) => !z || typeof z !== 'object')) throw new Error(`Die Datei ist unvollständig (${name}).`);
  }
  return s;
}

const auswahl = (sicherung, gruppen) => Object.fromEntries(
  GRUPPEN.filter((g) => gruppen.includes(g.id)).flatMap((g) => g.tabellen)
    .filter((t) => sicherung.tabellen[t]).map((t) => [t, sicherung.tabellen[t]]));

/** Die woechentlichen Sicherungen aus der Datenbank (db/38), neueste zuerst. `null`: noch nicht eingerichtet. */
export async function ladeStaende() {
  const { data, error } = await supabase.from('sicherungen').select('id, erstellt, zeilen').order('id', { ascending: false });
  if (tabelleFehlt(error)) return null;
  if (error) throw error;
  return data;
}

/** Eine davon, in derselben Form wie eine Sicherungsdatei. */
export async function ladeStand(id) {
  const { data, error } = await supabase.from('sicherungen').select('erstellt, daten').eq('id', id).single();
  if (error) throw error;
  return { app: '90Proof', erstellt: data.erstellt, tabellen: data.daten };
}

/** Nur zaehlen, was sich aendern wuerde. Die Datenbank rechnet, siehe db/37. */
export async function pruefeEinspielen(sicherung, gruppen) {
  return supabase.rpc('spiele_sicherung_ein', { daten: auswahl(sicherung, gruppen), nur_pruefen: true });
}

/** Einspielen. `pruefung` ist das Ergebnis der Vorschau: weicht der Stand ab, bricht die Datenbank ab. */
export async function spieleEin(sicherung, gruppen, pruefung) {
  return supabase.rpc('spiele_sicherung_ein', { daten: auswahl(sicherung, gruppen), nur_pruefen: false, erwartet: pruefung });
}
