import { supabaseDb, tabelleFehlt } from './supabase';

const TABELLEN = [
  'matches', 'players', 'finances', 'transactions', 'bans', 'spieler_des_spiels', 'spieler_wechsel',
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
