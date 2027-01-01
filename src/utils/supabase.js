// Enhanced Supabase client with fallback support for React
import { createClient } from '@supabase/supabase-js';
import {
    addFifaVersionToData,
    createFifaVersionFilter,
    shouldFilterByFifaVersion,
} from './fifaVersionManager.js';

// Supabase configuration
const supabaseUrl = 'https://buduldeczjwnjvsckqat.supabase.co';
const supabaseKey = 'sb_publishable_wcOHaKNEW9rQ3anrRNlEpA_r1_wGda3';

/**
 * DEMO-MODUS NUR AUF DEM EIGENEN RECHNER.
 *
 * Frueher sprang die App auch im Echtbetrieb auf die Demo-Daten um, sobald
 * eine Abfrage scheiterte. Ein Funkloch zeigte damit erfundene Spiele — und
 * weil die Buchungslogik den Kontostand ueber dieselbe Abfrage liest und
 * danach zurueckschreibt, konnte ein Demo-Kontostand in der echten Datenbank
 * landen. Ein Fehler ist jetzt ein Fehler.
 */
const usingFallback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// Sample data for fallback mode (enhanced with proper schema including fifa_version)
//
// SAISON: Die laufende Saison hier muss die sein, die die App fuer aktuell
// haelt (getCurrentFifaVersion() -> FC26). Stand hier FC25, lieferte JEDE
// Abfrage mit Saisonfilter still eine leere Liste — die Startseite sagte
// "Noch kein Spiel erfasst" und "0 € : 0 €", obwohl Spiele und Finanzen
// direkt daneben im selben Objekt standen. Nur die Ansichten mit
// skipFifaFilter (Duell) zeigten etwas, was den Widerspruch verdeckte.
//
// Die FC24-Zeilen bleiben FC24: sie bilden absichtlich den Fall ab, dass
// derselbe Mensch ueber mehrere Saisons eine eigene Spielerzeile hat.
const fallbackData = {
  matches: [
    // Drei Partien an EINEM Abend (12.08.) — Spiel 6, 7 und 8.
    //
    // Bis hierhin hatte jeder Abend in den Testdaten genau ein Spiel. Damit
    // war die Nummerierung innerhalb eines Abends nie ausgeloest: jede
    // Gruppe hatte ein Element, alles hiess "Match #1", und dass die Nummern
    // rueckwaerts liefen, konnte man gar nicht sehen. Mehrere Partien an
    // einem Abend sind aber der Normalfall.
    {
      id: 8,
      date: '2026-08-12',
      teama: 'AEK',
      teamb: 'Real',
      goalsa: 3,
      goalsb: 1,
      goalslista: [{ player: 'Max Müller', player_id: 1, count: 2 }, { player: 'Leon Wagner', player_id: 3, count: 1 }],
      goalslistb: [{ player: 'Jan Becker', player_id: 4, count: 1 }],
      yellowa: 0, reda: 0, yellowb: 2, redb: 0,
      manofthematch: 'Max Müller',
      manofthematch_player_id: 1,
      prizeaek: 5000, prizereal: 0,
      fifa_version: 'FC26'
    },
    {
      id: 7,
      date: '2026-08-12',
      teama: 'AEK',
      teamb: 'Real',
      goalsa: 2,
      goalsb: 0,
      goalslista: [{ player: 'Leon Wagner', player_id: 3, count: 1 }, { player: 'Max Müller', player_id: 1, count: 1 }],
      goalslistb: [],
      yellowa: 1, reda: 0, yellowb: 0, redb: 0,
      manofthematch: 'Leon Wagner',
      manofthematch_player_id: 3,
      prizeaek: 5000, prizereal: 0,
      fifa_version: 'FC26'
    },
    // Zweiter Sieg in Folge fuer Alexander.
    //
    // Ohne dieses Spiel wechselten sich die Ergebnisse in den Testdaten
    // lueckenlos ab — es gab also nie eine Serie, und die Serienanzeige der
    // Startseite war nicht ausloesbar. Max Mueller ist seit heute wieder bei
    // Alexander (Wechsel am selben Tag zaehlt der neuen Seite), trifft hier
    // also fuer AEK.
    {
      id: 6,
      date: '2026-08-12',
      teama: 'AEK',
      teamb: 'Real',
      goalsa: 2,
      goalsb: 1,
      goalslista: [{ player: 'Max Müller', player_id: 1, count: 1 }, { player: 'Leon Wagner', player_id: 3, count: 1 }],
      goalslistb: [{ player: 'Ben Richter', player_id: 6, count: 1 }],
      yellowa: 0,
      reda: 0,
      yellowb: 1,
      redb: 0,
      manofthematch: 'Leon Wagner',
      manofthematch_player_id: 3,
      prizeaek: 5000,
      prizereal: 0,
      fifa_version: 'FC26'
    },
    // Ein Spiel WAEHREND Max Muellers Real-Zeit (19.01.-21.01.).
    //
    // Ohne so einen Fall gab es in den Testdaten keinen einzigen Menschen,
    // der fuer beide Seiten getroffen hat — und damit war die ganze
    // Zuordnung "welches Tor gehoert welcher Seite" im Demo-Modus nicht zu
    // sehen. Der 19.01. ist zugleich sein Wechseltag: der zaehlt der NEUEN
    // Seite, er spielt an dem Abend also fuer Real.
    {
      id: 5,
      date: '2026-08-10',
      teama: 'AEK',
      teamb: 'Real',
      goalsa: 1,
      goalsb: 2,
      goalslista: [{ player: 'Leon Wagner', player_id: 3, count: 1 }],
      goalslistb: [{ player: 'Max Müller', player_id: 1, count: 2 }],
      yellowa: 0,
      reda: 0,
      yellowb: 0,
      redb: 0,
      manofthematch: 'Max Müller',
      manofthematch_player_id: 1,
      prizeaek: 0,
      prizereal: 5000,
      fifa_version: 'FC26'
    },
    { 
      id: 1, 
      date: '2026-08-06', 
      teama: 'AEK', 
      teamb: 'Real', 
      goalsa: 2, 
      goalsb: 1, 
      goalslista: [{ player: 'Max Müller', player_id: 1, count: 1 }, { player: 'Leon Wagner', player_id: 3, count: 1 }],
      goalslistb: [{ player: 'Jan Becker', player_id: 4, count: 1 }],
      yellowa: 1,
      reda: 0,
      yellowb: 2,
      redb: 0,
      manofthematch: 'Max Müller',
      manofthematch_player_id: 1,
      prizeaek: 5000,
      prizereal: 3000,
      fifa_version: 'FC26'
    },
    { 
      id: 2, 
      date: '2026-08-01', 
      teama: 'AEK', 
      teamb: 'Real', 
      goalsa: 1, 
      goalsb: 3, 
      goalslista: [{ player: 'Max Müller', player_id: 1, count: 1 }],
      goalslistb: [{ player: 'Jan Becker', player_id: 4, count: 2 }, { player: 'Ben Richter', player_id: 6, count: 1 }],
      yellowa: 2,
      reda: 1,
      yellowb: 0,
      redb: 0,
      manofthematch: 'Jan Becker',
      manofthematch_player_id: 4,
      prizeaek: 2000,
      prizereal: 5000,
      fifa_version: 'FC26'
    },
    { 
      id: 3, 
      date: '2026-07-27', 
      teama: 'AEK', 
      teamb: 'Real', 
      goalsa: 0, 
      goalsb: 0, 
      goalslista: [],
      goalslistb: [],
      yellowa: 1,
      reda: 0,
      yellowb: 1,
      redb: 0,
      manofthematch: null,
      manofthematch_player_id: null,
      prizeaek: 2500,
      prizereal: 2500,
      fifa_version: 'FC26'
    },
    // Ein Spiel MIT Toren, aber OHNE Torschuetzenliste. Genau dieser Fall
    // steckt laut Statusbericht in fast der Haelfte der echten Spiele — ohne
    // ihn in den Testdaten faellt beim Entwickeln nie auf, dass alle
    // spielerbezogenen Zahlen dort ins Leere zaehlen.
    {
      id: 4,
      date: '2026-08-11',
      teama: 'AEK',
      teamb: 'Real',
      goalsa: 3,
      goalsb: 2,
      goalslista: [],
      goalslistb: [],
      yellowa: 0,
      reda: 0,
      yellowb: 1,
      redb: 0,
      manofthematch: null,
      manofthematch_player_id: null,
      prizeaek: 6000,
      prizereal: 1000,
      fifa_version: 'FC26'
    }
  ],
  players: [
    { id: 1, name: 'Max Müller', team: 'AEK', position: 'ST', goals: 8, value: 15.5, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    { id: 2, name: 'Tom Schmidt', team: 'AEK', position: 'TH', goals: 0, value: 8.2, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    { id: 3, name: 'Leon Wagner', team: 'AEK', position: 'IV', goals: 5, value: 12.0, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    { id: 4, name: 'Jan Becker', team: 'Real', position: 'ST', goals: 7, value: 18.3, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    // Sein Wechsel nach "Ehemalige" steht in spieler_wechsel — dann muss die
    // Spielerzeile das auch sagen. Stand hier 'Real', war das genau der
    // Widerspruch, den db/26 als Fehler meldet (Kader sagt X, Verlauf sagt Y).
    { id: 5, name: 'Paul Klein', team: 'Ehemalige', position: 'TH', goals: 0, value: 9.1, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    { id: 6, name: 'Ben Richter', team: 'Real', position: 'ZM', goals: 2, value: 14.7, created_at: '2026-07-23T10:00:00Z', fifa_version: 'FC26' },
    // Ein Ehemaliger und ein Spieler ueber zwei Saisons: seit dem Import der
    // Altsaisons sind das die haeufigsten Faelle in den echten Daten, waren
    // hier aber gar nicht vertreten — Darstellungsfehler bei beiden fielen
    // deshalb im Demo-Modus nicht auf.
    { id: 7, name: 'Kai Vogel', team: 'Ehemalige', position: 'LF', goals: 9, value: 0, created_at: '2025-07-23T10:00:00Z', fifa_version: 'FC24' },
    { id: 8, name: 'Max Müller', team: 'Real', position: 'ST', goals: 12, value: 11.0, created_at: '2025-07-23T10:00:00Z', fifa_version: 'FC24' }
  ],
  bans: [
    { id: 1, player_id: 1, team: 'AEK', type: 'Gelb-Rote Karte', totalgames: 1, matchesserved: 0, reason: 'Gelb-Rot', fifa_version: 'FC26' },
    { id: 2, player_id: 4, team: 'Real', type: 'Unsportlichkeit', totalgames: 2, matchesserved: 0, reason: 'Unsportlichkeit', fifa_version: 'FC26' }
  ],
  // Spielerwechsel. Ohne diese Zeilen zeigt der Demo-Modus die Transferliste
  // und die Laufbahn auf der Spielerkarte nur leer — die Funktionen liessen
  // sich dann ohne echte Datenbank nie ansehen.
  //
  // Max Mueller ist der interessante Fall: Startzeile bei AEK, spaeter zu
  // Real und wieder zurueck. Genau daran zeigt sich, wofuer der Verlauf da
  // ist, und dass seine Tore bei der Seite bleiben, fuer die sie fielen.
  spieler_wechsel: [
    { id: 1, person_key: 'maxmuller', name: 'Max Müller', spieler_id: 1,
      von: null, nach: 'AEK', datum: '2026-07-23', fifa_version: 'FC26',
      transaktion_id: null, notiz: 'Stand bei Einführung der Wechsel-Erfassung' },
    // Die Daten liegen bewusst NACH seinen AEK-Toren (10.01. und 15.01.) und
    // um das Spiel vom 20.01. herum: sonst erzaehlte der Demo-Bestand etwas
    // Widerspruechliches — Tor fuer AEK an einem Tag, an dem er laut Verlauf
    // bei Real stand. So passen Torschuetzenlisten und Verlauf zusammen.
    { id: 2, person_key: 'maxmuller', name: 'Max Müller', spieler_id: 1,
      von: 'AEK', nach: 'Real', datum: '2026-08-10', fifa_version: 'FC26',
      transaktion_id: 20, notiz: 'Spielerkauf · 4.000 €' },
    { id: 3, person_key: 'maxmuller', name: 'Max Müller', spieler_id: 1,
      von: 'Real', nach: 'AEK', datum: '2026-08-12', fifa_version: 'FC26',
      transaktion_id: null, notiz: 'Tausch gegen Klein' },
    { id: 4, person_key: 'leonwagner', name: 'Leon Wagner', spieler_id: 3,
      von: null, nach: 'AEK', datum: '2026-07-23', fifa_version: 'FC26',
      transaktion_id: null, notiz: 'Stand bei Einführung der Wechsel-Erfassung' },
    { id: 5, person_key: 'janbecker', name: 'Jan Becker', spieler_id: 4,
      von: null, nach: 'Real', datum: '2026-07-23', fifa_version: 'FC26',
      transaktion_id: null, notiz: 'Stand bei Einführung der Wechsel-Erfassung' },
    { id: 6, person_key: 'paulklein', name: 'Paul Klein', spieler_id: 5,
      von: 'Real', nach: 'Ehemalige', datum: '2026-08-12', fifa_version: 'FC26',
      transaktion_id: null, notiz: 'Tausch gegen Müller' },
  ],
  transactions: [
    { id: 1, amount: 5000, info: 'Siegprämie', team: 'AEK', date: '2026-08-06', type: 'Preisgeld', match_id: 1, fifa_version: 'FC26' },
    { id: 2, amount: -2000, info: 'Kartenstrafe', team: 'Real', date: '2026-08-01', type: 'Strafe', match_id: 2, fifa_version: 'FC26' },
    { id: 20, amount: -4000, info: 'Max Müller · AEK → Real', team: 'Real', date: '2026-08-10', type: 'Spielerkauf', match_id: null, fifa_version: 'FC26' },
    { id: 3, amount: 3000, info: 'Sponsoring', team: 'Real', date: '2026-07-30', type: 'Sonstiges', match_id: null, fifa_version: 'FC26' },
    { id: 4, amount: 1000, info: 'Spieler des Spiels Bonus', team: 'AEK', date: '2026-08-06', type: 'SdS Bonus', match_id: 1, fifa_version: 'FC26' },
    { id: 5, amount: -500, info: 'Gelb-Rot Strafe', team: 'AEK', date: '2026-08-01', type: 'Strafe', match_id: 2, fifa_version: 'FC26' },
    { id: 6, amount: 2500, info: 'Unentschieden Prämie', team: 'AEK', date: '2026-07-27', type: 'Preisgeld', match_id: 3, fifa_version: 'FC26' },
    { id: 7, amount: 2500, info: 'Unentschieden Prämie', team: 'Real', date: '2026-07-27', type: 'Preisgeld', match_id: 3, fifa_version: 'FC26' }
  ],
  finances: [
    { id: 1, team: 'AEK', balance: 25000, debt: 0, fifa_version: 'FC26' },
    { id: 2, team: 'Real', balance: 18000, debt: 2000, fifa_version: 'FC26' }
  ],
  spieler_des_spiels: [
    // Die Tabelle haelt inzwischen ueber tausend Auszeichnungen aus neun
    // Saisons, war hier aber leer — Auswertungen darueber liessen sich im
    // Demo-Modus deshalb gar nicht pruefen.
    // Zusammen hoechstens so viele wie es Spiele gibt (FC25 hat drei) —
    // sonst zeigt die Quote "Spieler des Spiels je Spiel" ueber 100 %.
    { id: 1, name: 'Jan Becker', team: 'Real', count: 2, fifa_version: 'FC26' },
    { id: 2, name: 'Max Müller', team: 'AEK', count: 1, fifa_version: 'FC26' },
    { id: 3, name: 'Max Müller', team: 'Real', count: 6, fifa_version: 'FC24' },
    { id: 4, name: 'Kai Vogel', team: 'Ehemalige', count: 2, fifa_version: 'FC24' }
  ],
  // Bierbörse. Die Daten sind so gewaehlt, dass jeder Fall einmal vorkommt:
  // ein Bier auf zwei Boersen (Verlauf), alle drei Zahler-Varianten plus eine
  // Runde ohne Zahler, und eine Bewertung, bei der die beiden drei Punkte
  // auseinanderliegen.
  bier_katalog: [
    { id: 1, name: 'Augustiner Helles', ean: '4104300005008', brauerei: 'Augustiner', art: 'Helles', alkohol: 5.2, land: 'Deutschland' },
    { id: 2, name: 'Tannenzäpfle', brauerei: 'Rothaus', art: 'Pils', alkohol: 5.1, land: 'Deutschland' },
    { id: 3, name: 'Schneider Weisse', brauerei: 'Schneider', art: 'Weizen', alkohol: 5.4, land: 'Deutschland' },
    { id: 4, name: 'Salvator', brauerei: 'Paulaner', art: 'Doppelbock', alkohol: 7.9, land: 'Deutschland' },
    // Zwei Biere DERSELBEN Brauerei mit weit auseinanderliegenden Noten —
    // sonst faellt "nach Note" zufaellig mit "nach Brauerei" zusammen und die
    // Sortierung ist gar nicht zu pruefen.
    { id: 5, name: 'Zwickl', brauerei: 'Augustiner', art: 'Kellerbier', alkohol: 5.0, land: 'Belgien' }
  ],
  bierboersen: [
    { id: 1, name: 'Bierbörse Dortmund', ort: 'Dortmund', datum: '2026-06-14' },
    { id: 2, name: 'Sommerabend Balkon', ort: 'Zuhause', datum: '2026-07-26' },
    // Am 12.08. wird GESPIELT und getrunken. Ohne diesen Abend liesse sich
    // der Fall, um den es bei 90Proof geht, mit den Demodaten gar nicht
    // zeigen: die beiden anderen Boersen liegen auf Tagen ohne Spiel.
    { id: 3, name: 'Spielabend mit Bier', ort: 'Zuhause', datum: '2026-08-12' }
  ],
  // Drei Zeilen mit Kategorien (db/21), zwei bewusst ohne — so laesst sich
  // beides pruefen: die neue Aufschluesselung und die alten Eintraege, die nur
  // eine Gesamtnote haben und weiter mitzaehlen muessen.
  bier_verkostungen: [
    { id: 1, boerse_id: 1, bier_id: 1, preis: 4.5, groesse_ml: 500, anzahl_aek: 2, anzahl_real: 1, note_aek: 8, note_real: 9, bezahlt_von: 'AEK', wieder_aek: true, wieder_real: true,
      noten_aek: { geschmack: 8, aussehen: 8, preisleistung: 8, katerfaktor: 9 },
      noten_real: { geschmack: 10, aussehen: 9, preisleistung: 8, katerfaktor: 10 }, notiz: 'Perfekt gezapft.' },
    { id: 2, boerse_id: 1, bier_id: 2, preis: 3.8, groesse_ml: 330, anzahl_aek: 1, anzahl_real: 2, note_aek: 7, note_real: 4, bezahlt_von: 'geteilt', wieder_aek: true, wieder_real: false,
      noten_aek: { geschmack: 8, aussehen: 7, preisleistung: 6 },
      noten_real: { geschmack: 3, aussehen: 6, preisleistung: 3 } },
    { id: 3, boerse_id: 1, bier_id: 4, preis: 5.2, groesse_ml: 330, anzahl_aek: 1, anzahl_real: 1, note_aek: 6, note_real: 7, bezahlt_von: null, wieder_aek: false, wieder_real: true,
      noten_aek: { geschmack: 5, aussehen: 8, preisleistung: 5, abgang: 4 },
      noten_real: { geschmack: 7, aussehen: 8, preisleistung: 6, abgang: 7 } },
    { id: 4, boerse_id: 2, bier_id: 1, preis: 2.4, groesse_ml: 500, anzahl_aek: 1, anzahl_real: 2, note_aek: 9, note_real: 8, bezahlt_von: 'Real', wieder_aek: true, wieder_real: true },
    { id: 6, boerse_id: 2, bier_id: 5, preis: 2.9, groesse_ml: 500, anzahl_aek: 1, anzahl_real: 1, note_aek: 3, note_real: 4, bezahlt_von: 'AEK', wieder_aek: false, wieder_real: false },
    { id: 5, boerse_id: 2, bier_id: 3, preis: 3.1, groesse_ml: 500, anzahl_aek: 1, anzahl_real: 0, note_aek: 5, note_real: null, bezahlt_von: 'Real', wieder_aek: false, wieder_real: null }
,
    { id: 90, boerse_id: 3, bier_id: 1, preis: 2.4, groesse_ml: 500, anzahl_aek: 2, anzahl_real: 2,
      note_aek: 8, note_real: 7, bezahlt_von: 'Real', wieder_aek: true, wieder_real: true },
    { id: 91, boerse_id: 3, bier_id: 4, preis: 3.6, groesse_ml: 330, anzahl_aek: 1, anzahl_real: 2,
      note_aek: 6, note_real: 8, bezahlt_von: 'AEK', wieder_aek: false, wieder_real: true }
  ],
  // Eigene Bewertungskategorien (db/28). Eine aktive und eine stillgelegte —
  // nur so ist im Demo-Modus zu sehen, dass ausgeblendete Kategorien ihre
  // Noten behalten und sich zurueckholen lassen.
  bier_kategorien: [
    { id: 'katerfaktor', label: 'Kater-Faktor', hilfe: 'Wie war der nächste Morgen?',
      gruppe: 'Eigene', aktiv: true, sortierung: 1 },
    { id: 'flaschendruck', label: 'Flaschendruck', hilfe: 'Zischt es beim Öffnen?',
      gruppe: 'Eigene', aktiv: false, sortierung: 2 }
  ],
  // Eine Zeile, genau wie in der DB (id = 1 ist per Pruefregel erzwungen).
  bierboerse_einstellungen: [
    { id: 1, modus: 'einfach', kategorien: ['geschmack', 'aussehen', 'preisleistung', 'katerfaktor'],
      // db/29: Werte auf Vorrat, an denen noch kein Bier haengt.
      eigene_listen: { brauerei: ['Weihenstephan'], art: [], land: [] } }
  ]
};

/* --------------------------------------------------------------------------
   Demo-Client (nur localhost)
   -------------------------------------------------------------------------- */

const DEMO_SITZUNG = 'supabase.auth.token';

function createFallbackClient() {
  let sitzung = null;
  let zuhoerer = [];
  try { sitzung = JSON.parse(localStorage.getItem(DEMO_SITZUNG) || 'null'); } catch { /* unlesbar */ }

  const setze = (neu, ereignis) => {
    sitzung = neu;
    try {
      if (neu) localStorage.setItem(DEMO_SITZUNG, JSON.stringify(neu));
      else localStorage.removeItem(DEMO_SITZUNG);
    } catch { /* Quota */ }
    zuhoerer.forEach((fn) => setTimeout(() => fn(ereignis, neu), 0));
  };

  return {
    auth: {
      getSession: async () => ({ data: { session: sitzung }, error: null }),
      getUser: async () => ({ data: { user: sitzung?.user || null }, error: null }),
      onAuthStateChange: (fn) => {
        zuhoerer.push(fn);
        setTimeout(() => fn('INITIAL_SESSION', sitzung), 0);
        return { data: { subscription: { unsubscribe: () => { zuhoerer = zuhoerer.filter((f) => f !== fn); } } } };
      },
      signInWithPassword: async ({ email, password }) => {
        if (!email || !password) {
          return { data: {}, error: new Error('E-Mail und Passwort sind erforderlich.') };
        }
        const jetzt = Date.now();
        setze({
          user: {
            id: `demo-user-${jetzt}`, email, created_at: new Date(jetzt).toISOString(),
            app_metadata: { provider: 'demo' }, user_metadata: { demo_mode: true },
            aud: 'authenticated', role: 'authenticated',
          },
          access_token: `demo-token-${jetzt}`, refresh_token: `demo-refresh-${jetzt}`,
          expires_at: jetzt / 1000 + 3600, expires_in: 3600, token_type: 'bearer',
        }, 'SIGNED_IN');
        return { data: { user: sitzung.user, session: sitzung }, error: null };
      },
      signOut: async () => { setze(null, 'SIGNED_OUT'); return { error: null }; },
    },
    // Nur der Notnagel fuer Stellen, die am Client vorbei an supabaseDb gehen.
    from: () => ({
      select: () => Promise.resolve({ data: [], error: null }),
      insert: () => Promise.resolve({ data: null, error: null }),
      update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
      delete: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
    }),
  };
}

// Kein eigener Aufsatz mehr auf onAuthStateChange: der alte meldete 100 ms nach
// dem Start pauschal SIGNED_OUT und warf damit jede gueltige Sitzung raus —
// nach jedem Neuladen stand man wieder vor der Anmeldung.
const supabase = usingFallback
  ? createFallbackClient()
  : createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 2 } },
  });

/* --------------------------------------------------------------------------
   Datenbankoperationen — jede liefert { data, error } und wirft nie
   -------------------------------------------------------------------------- */

/** Supabase schneidet bei 1000 Zeilen ohne Hinweis ab. */
const SEITE = 1000;

/** Gibt es die Tabelle (noch) nicht? Dann fehlt eine Migration, kein Netz. */
export function tabelleFehlt(error) {
  return ['42P01', 'PGRST205'].includes(error?.code);
}

const alsFehler = (e) => (e instanceof Error ? e : Object.assign(new Error(e?.message || String(e)), e));

function demoZeilen(table, { eq, order, limit }) {
  // Kopie, nicht das Original: sonst liefert jede Abfrage dieselbe
  // Array-Referenz, und ein useMemo([daten]) sieht nach dem Speichern keine
  // Aenderung. Die echte Datenbank liefert jedes Mal ein frisches Array.
  let data = [...(fallbackData[table] || [])];
  Object.entries(eq || {}).forEach(([k, v]) => { data = data.filter((z) => z[k] === v); });
  if (order) {
    const richtung = order.ascending === false ? -1 : 1;
    data.sort((a, b) => {
      const x = a[order.column], y = b[order.column];
      if (x === y) return 0;
      return (x > y ? 1 : -1) * richtung;
    });
  }
  return limit ? data.slice(0, limit) : data;
}

async function angemeldet() {
  // Ohne Netz wartet getSession() bis zu 30 Sekunden auf einen neuen Token.
  if (navigator.onLine === false) throw new Error('Failed to fetch: keine Internetverbindung');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Nicht angemeldet. Bitte melde dich erneut an.');
}

export const supabaseDb = {
  async select(table, query = '*', options = {}) {
    const eq = { ...options.eq };
    if (shouldFilterByFifaVersion(table) && !options.skipFifaFilter) {
      Object.assign(eq, createFifaVersionFilter());
    }
    if (usingFallback) return { data: demoZeilen(table, { ...options, eq }), error: null };

    try {
      await angemeldet();
      const bauen = () => {
        let q = supabase.from(table).select(query);
        Object.entries(eq).forEach(([k, v]) => { q = q.eq(k, v); });
        if (options.order) {
          q = q.order(options.order.column, { ascending: options.order.ascending !== false });
        }
        return q;
      };
      if (options.limit) {
        const r = await bauen().limit(options.limit);
        return r.error ? { data: null, error: r.error } : r;
      }
      const erste = await bauen();
      if (erste.error) return { data: null, error: erste.error };
      if (erste.data.length < SEITE) return erste;

      // Mehr als eine Seite: von vorn, mit eindeutiger Reihenfolge. Ohne die id
      // als letztes Kriterium koennten Zeilen zwischen zwei Seiten verrutschen.
      const alle = [];
      for (let von = 0; ; von += SEITE) {
        const r = await bauen().order('id', { ascending: true }).range(von, von + SEITE - 1);
        if (r.error) return { data: null, error: r.error };
        alle.push(...r.data);
        if (r.data.length < SEITE) return { data: alle, error: null };
      }
    } catch (e) {
      return { data: null, error: alsFehler(e) };
    }
  },

  async insert(table, data) {
    // Haelt den laufenden Abend offen, siehe beendeFaellige in abende.js.
    try { localStorage.setItem('fusta_letzte_eingabe', new Date().toISOString()); } catch { /* Quota */ }

    // Eine ausdruecklich genannte Saison bleibt stehen: wer ein altes Spiel
    // bearbeitet, darf es nicht in die laufende Saison verschieben.
    const zeile = shouldFilterByFifaVersion(table) && !data.fifa_version
      ? addFifaVersionToData(data) : data;

    if (usingFallback) {
      const neu = { ...zeile, id: Date.now() + Math.floor(Math.random() * 1000), created_at: new Date().toISOString() };
      fallbackData[table] = [neu, ...(fallbackData[table] || [])];
      return { data: neu, error: null };
    }
    try {
      await angemeldet();
      return await supabase.from(table).insert(zeile).select().single();
    } catch (e) {
      return { data: null, error: alsFehler(e) };
    }
  },

  async update(table, data, id) {
    if (usingFallback) {
      const i = (fallbackData[table] || []).findIndex((z) => z.id === id);
      if (i === -1) return { data: { ...data, id }, error: null };
      fallbackData[table][i] = { ...fallbackData[table][i], ...data };
      return { data: fallbackData[table][i], error: null };
    }
    try {
      await angemeldet();
      return await supabase.from(table).update(data).eq('id', id).select().single();
    } catch (e) {
      return { data: null, error: alsFehler(e) };
    }
  },

  async delete(table, id) {
    if (usingFallback) {
      const i = (fallbackData[table] || []).findIndex((z) => z.id === id);
      return { data: i === -1 ? { id } : fallbackData[table].splice(i, 1)[0], error: null };
    }
    try {
      await angemeldet();
      // Mit select: fehlt das Recht, loescht die Datenbank null Zeilen und
      // meldet KEINEN Fehler. Ohne Nachsehen hiesse das "geloescht".
      const r = await supabase.from(table).delete().eq('id', id).select('id');
      if (!r.error && r.data.length === 0) {
        return { data: null, error: new Error('Nichts gelöscht: Eintrag nicht vorhanden oder keine Berechtigung.') };
      }
      return r;
    } catch (e) {
      return { data: null, error: alsFehler(e) };
    }
  },
};

/**
 * Alle Schritte in einer Transaktion, siehe utils/stapel.js und db/35.
 * @returns {Promise<{data: {ids: object}|null, error: Error|null}>}
 */
supabaseDb.stapel = async (schritte, vorgang) => {
  try { localStorage.setItem('fusta_letzte_eingabe', new Date().toISOString()); } catch { /* Quota */ }
  if (usingFallback) {
    const ids = {};
    schritte.forEach(({ art, tabelle, id, daten, ref }, i) => {
      const zeilen = (fallbackData[tabelle] ||= []);
      const stelle = zeilen.findIndex((z) => z.id === id);
      if (art === 'neu') {
        const neu = { id: Date.now() + i, created_at: new Date().toISOString(), ...daten };
        for (const f of Object.keys(neu)) if (/^neu:\d+$/.test(neu[f])) neu[f] = ids[neu[f]];
        ids[ref] = neu.id;
        zeilen.unshift(neu);
      } else if (art === 'aendern') zeilen[stelle] = { ...zeilen[stelle], ...daten };
      else zeilen.splice(stelle, 1);
    });
    return { data: { ids }, error: null };
  }
  try {
    await angemeldet();
    return await supabase.rpc('buche_stapel', { schritte, vorgang });
  } catch (e) {
    return { data: null, error: alsFehler(e) };
  }
};

/** Ergebnis auspacken: liefert data oder wirft. Fuer alles, was weiterrechnet. */
export async function oderWirf(versprechen) {
  const { data, error } = await versprechen;
  if (error) throw alsFehler(error);
  return data;
}

export { supabase, usingFallback };
