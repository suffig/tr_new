import { supabaseDb } from '../supabase';
import { ladeEigeneListen } from './listen';

/* ===========================================================================
   Bewertung: einfach oder ausführlich (db/21_bierboerse_kategorien.sql)
   =========================================================================== */

/**
 * Was sich an einem Bier bewerten lässt.
 *
 * Der Katalog steht im Code, nicht in der Datenbank: eine neue Kategorie ist
 * damit eine Zeile hier statt einer Migration. In der Datenbank steht nur,
 * welche davon gerade abgefragt werden (bierboerse_einstellungen.kategorien)
 * und die vergebenen Noten als JSONB.
 *
 * `standard` markiert die Vorauswahl — drei reichen für den Anfang, alles
 * andere schaltet man in den Einstellungen dazu.
 */
export const KATEGORIE_KATALOG = [
  // Der erste Eindruck
  { id: 'aussehen', label: 'Aussehen', hilfe: 'Farbe, Klarheit, Schaumkrone', gruppe: 'Optik', standard: true },
  { id: 'schaum', label: 'Schaum', hilfe: 'Wie fest, wie lange er steht', gruppe: 'Optik' },
  { id: 'geruch', label: 'Geruch', hilfe: 'Was in der Nase ankommt', gruppe: 'Optik' },

  // Der Kern
  { id: 'geschmack', label: 'Geschmack', hilfe: 'Der Gesamteindruck im Mund', gruppe: 'Geschmack', standard: true },
  { id: 'antrunk', label: 'Antrunk', hilfe: 'Der erste Schluck', gruppe: 'Geschmack' },
  { id: 'abgang', label: 'Abgang', hilfe: 'Was bleibt, nachdem geschluckt ist', gruppe: 'Geschmack' },
  { id: 'bittere', label: 'Bittere', hilfe: 'Hopfen — 0 süß, 10 sehr bitter', gruppe: 'Geschmack' },
  { id: 'malz', label: 'Malz', hilfe: 'Brot, Karamell, Röstaromen', gruppe: 'Geschmack' },
  { id: 'frische', label: 'Frische', hilfe: 'Spritzig oder schal', gruppe: 'Geschmack' },
  { id: 'koerper', label: 'Körper', hilfe: 'Dünn oder vollmundig', gruppe: 'Geschmack' },

  // Drumherum
  { id: 'preisleistung', label: 'Preis-Leistung', hilfe: 'War es das Geld wert?', gruppe: 'Drumherum', standard: true },
  { id: 'suffigkeit', label: 'Suffigkeit', hilfe: 'Könnte man davon drei trinken?', gruppe: 'Drumherum' },
  { id: 'temperatur', label: 'Temperatur', hilfe: 'Richtig kalt ausgeschenkt?', gruppe: 'Drumherum' },
  { id: 'zapfung', label: 'Zapfung', hilfe: 'Sauber gezapft oder hingerotzt', gruppe: 'Drumherum' },
  { id: 'etikett', label: 'Etikett', hilfe: 'Flasche, Aufmachung, Name', gruppe: 'Drumherum' },
  // ABGELÖST von der Ja/Nein-Frage „Nochmal kaufen?" unten im Formular.
  // Beide fragen dasselbe, nur einmal als Note von 0 bis 10 und einmal als
  // Ja/Nein — und zwei Antworten auf dieselbe Frage können sich widersprechen.
  // Die Ja/Nein-Variante gewinnt: sie ist schneller, und die Auswertung
  // („50 % würden wieder") braucht eine klare Antwort, keine 6,5.
  //
  // Die Kategorie wird NICHT gelöscht: wer sie schon benutzt hat, hat Noten
  // darunter stehen, und die sollen weiter zu sehen sein. Sie taucht nur
  // nicht mehr in der Auswahl auf — siehe waehlbareKategorien().
  { id: 'wiederholung', label: 'Nochmal?', hilfe: 'Würdest du es wieder bestellen?',
    gruppe: 'Drumherum', abgeloest: 'die Ja/Nein-Frage „Nochmal kaufen?"' },
];

export const STANDARD_KATEGORIEN = KATEGORIE_KATALOG.filter((k) => k.standard).map((k) => k.id);

/* ---------------------------------------------------------------------------
   Eigene Kategorien (db/28)

   Die mitgelieferten oben bleiben im Code, die selbst angelegten kommen aus
   der Tabelle. Der GESAMTKATALOG ist beides übereinandergelegt — und weil
   fast jede Stelle in der App "gib mir die Kategorie zu diesem Schlüssel"
   fragt, liegt die Zusammenführung an genau einer Stelle: hier.
   --------------------------------------------------------------------------- */

/**
 * Die eigenen Kategorien, wie sie zuletzt geladen wurden.
 *
 * Ein Modul-Zwischenspeicher und keine Abfrage je Aufruf: `kategorie()` wird
 * beim Zeichnen des Formulars und jeder Auswertung dutzendfach aufgerufen und
 * muss synchron antworten. Gefüllt wird er von ladeKategorien().
 */
let eigeneKategorien = [];

/** Eigene Kategorien aus der Datenbank holen und merken. */
export async function ladeKategorien() {
  try {
    const { data, error } = await supabaseDb.select('bier_kategorien', '*', { skipFifaFilter: true });
    if (error) throw error;
    eigeneKategorien = (data || []).map((k) => ({
      id: k.id,
      label: k.label,
      hilfe: k.hilfe || null,
      gruppe: k.gruppe || 'Eigene',
      aktiv: k.aktiv !== false,
      sortierung: Number(k.sortierung) || 0,
      eigen: true,
    })).sort((a, b) => a.sortierung - b.sortierung || String(a.label).localeCompare(String(b.label)));
    return eigeneKategorien;
  } catch {
    // Migration noch nicht eingespielt: die Bierbörse bleibt bedienbar, es
    // gibt dann eben nur die mitgelieferten Kategorien.
    eigeneKategorien = [];
    return eigeneKategorien;
  }
}

/** Mitgelieferte und eigene zusammen. Ausgeblendete sind NICHT dabei. */
export function alleKategorien() {
  return [...KATEGORIE_KATALOG, ...eigeneKategorien.filter((k) => k.aktiv)];
}

/** Auch die ausgeblendeten — für die Verwaltung und für alte Noten. */
export function alleKategorienMitStillgelegten() {
  return [...KATEGORIE_KATALOG, ...eigeneKategorien];
}

/**
 * Was in der Auswahl stehen darf.
 *
 * Abgelöste Kategorien fallen raus — ausser sie sind bereits gewählt. Wer
 * „Nochmal?" seit Monaten benutzt, soll sie nicht beim nächsten Öffnen der
 * Einstellungen verlieren; ihm wird nur nicht mehr angeboten, sie neu
 * dazuzunehmen. Ausgetragen wird sie erst, wenn er das selbst tut.
 */
export function waehlbareKategorien(gewaehlt = []) {
  return alleKategorien().filter((k) => !k.abgeloest || gewaehlt.includes(k.id));
}

/**
 * Nach Schlüssel nachschlagen.
 *
 * Sucht auch unter den AUSGEBLENDETEN. Eine stillgelegte Kategorie
 * verschwindet aus dem Formular, ihre bereits vergebenen Noten stehen aber
 * weiter in den Verkostungen — und die sollen in den Auswertungen ihren
 * Namen behalten statt als roher Schlüssel dazustehen.
 */
export const kategorie = (id) =>
  KATEGORIE_KATALOG.find((k) => k.id === id) ||
  eigeneKategorien.find((k) => k.id === id) ||
  null;

/**
 * Aus einer Bezeichnung einen Schlüssel bilden.
 *
 * Muss zur Prüfregel in db/28 passen: nur a-z und 0-9, 2 bis 32 Zeichen.
 * Umlaute werden aufgelöst statt entfernt — sonst würde aus "Süffigkeit"
 * "sffigkeit".
 */
export function schluesselAus(label) {
  const roh = String(label || '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return roh.slice(0, 32);
}

/** Ist dieser Schlüssel schon vergeben? Auch stillgelegte zählen. */
export const schluesselFrei = (id) =>
  !KATEGORIE_KATALOG.some((k) => k.id === id) && !eigeneKategorien.some((k) => k.id === id);

/** Eine eigene Kategorie anlegen. */
export async function legeKategorieAn({ label, hilfe = null, gruppe = 'Eigene' }) {
  const sauber = String(label || '').trim();
  if (!sauber) throw new Error('Die Kategorie braucht eine Bezeichnung.');
  const id = schluesselAus(sauber);
  if (id.length < 2) {
    throw new Error('Aus dieser Bezeichnung lässt sich kein Schlüssel bilden — bitte Buchstaben verwenden.');
  }
  if (!schluesselFrei(id)) {
    throw new Error(`„${sauber}" gibt es schon.`);
  }
  const sortierung = eigeneKategorien.reduce((m, k) => Math.max(m, k.sortierung), 0) + 1;
  const { error } = await supabaseDb.insert('bier_kategorien', {
    id, label: sauber, hilfe: hilfe?.trim() || null, gruppe, aktiv: true, sortierung,
  });
  if (error) throw error;
  await ladeKategorien();
  return id;
}

/**
 * Eine eigene Kategorie ausblenden oder zurückholen.
 *
 * Kein Löschen: die vergebenen Noten stecken in jeder einzelnen
 * Verkostungszeile und gehören zur Geschichte des Abends. Sie mitzulöschen
 * wäre unwiderruflich, sie stehen zu lassen und die Kategorie zu entfernen
 * hinterließe Noten ohne Namen.
 */
export async function setzeKategorieAktiv(id, aktiv) {
  const { error } = await supabaseDb.update('bier_kategorien', { aktiv }, id);
  if (error) throw error;
  await ladeKategorien();
}

/** Die Gruppen in der Reihenfolge, in der sie vorkommen. */
export const kategorieGruppen = () => [...new Set(alleKategorien().map((k) => k.gruppe))];

/** Rueckwaertskompatibel — hiess frueher so und wird noch importiert. */
export const KATEGORIE_GRUPPEN = [...new Set(KATEGORIE_KATALOG.map((k) => k.gruppe))];

/**
 * Einstellungen laden.
 *
 * Faellt auf die Vorauswahl zurueck, wenn die Tabelle noch nicht existiert —
 * die Bierboerse soll auch dann bedienbar sein, wenn die Migration noch nicht
 * gelaufen ist. Dann eben im einfachen Modus.
 */
export async function ladeEinstellungen() {
  // ZUERST die eigenen Kategorien holen. Unten wird die gespeicherte Auswahl
  // durch kategorie() gefiltert — und was der Katalog nicht kennt, faellt
  // dabei still raus. Ohne diese Zeile wuerde eine selbst angelegte Kategorie
  // gespeichert und beim naechsten Laden kommentarlos verschwinden.
  await ladeKategorien();
  await ladeEigeneListen();
  try {
    const { data, error } = await supabaseDb.select('bierboerse_einstellungen', '*', { skipFifaFilter: true });
    if (error) throw error;
    const e = (data || [])[0];
    if (!e) throw new Error('keine Zeile');
    return {
      modus: e.modus === 'ausfuehrlich' ? 'ausfuehrlich' : 'einfach',
      // Unbekannte Schluessel filtern: wer eine Kategorie aus dem Katalog
      // entfernt, soll keine leere Zeile im Formular bekommen.
      kategorien: (Array.isArray(e.kategorien) ? e.kategorien : []).filter(kategorie),
    };
  } catch {
    return { modus: 'einfach', kategorien: STANDARD_KATEGORIEN };
  }
}

/**
 * Einstellungen sichern.
 *
 * Die Migration legt die Zeile mit id = 1 an. Falls sie trotzdem fehlt —
 * versehentlich geloescht, oder die Datenbank wurde neu aufgesetzt —, wuerde
 * ein reines UPDATE keine Zeile treffen und mit einem Fehler enden, dessen
 * Ursache man dem Text nicht ansieht. Deshalb im zweiten Anlauf ein INSERT.
 */
export async function sichereEinstellungen({ modus, kategorien }) {
  const daten = { modus, kategorien, geaendert: new Date().toISOString() };
  const { error } = await supabaseDb.update('bierboerse_einstellungen', daten, 1);
  if (!error) return;

  const { error: fehler2 } = await supabaseDb.insert('bierboerse_einstellungen', { id: 1, ...daten });
  if (fehler2) throw fehler2;
}
