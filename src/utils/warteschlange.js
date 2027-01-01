/**
 * Spiele, die ohne Netz eingetragen wurden und noch gesendet werden muessen.
 *
 * Aufgehoben wird, was im Formular stand, nicht das Ergebnis der Rechnung:
 * Kontostaende koennen sich bis zum Senden aendern. Die Vorgangskennung ist
 * dagegen fest. Kam ein Versuch doch an und nur die Antwort ging verloren,
 * erkennt die Datenbank ihn daran wieder und bucht nicht doppelt.
 */
import { MatchBusinessLogic } from './matchBusinessLogic';
import { getCurrentFifaVersion } from './fifaVersionManager';
import { neuerVorgang } from './stapel';

const SPEICHER = 'fusta_warteschlange_v1';
const zuhoerer = new Set();

function lade() {
  try {
    const l = JSON.parse(localStorage.getItem(SPEICHER) || '[]');
    return Array.isArray(l) ? l : [];
  } catch { return []; }
}

let bild = lade();

function speichere(liste) {
  // Wirft bei vollem Speicher: dann darf niemand glauben, das Spiel sei sicher.
  localStorage.setItem(SPEICHER, JSON.stringify(liste));
  bild = liste;
  zuhoerer.forEach((fn) => fn());
}

export const wartende = () => bild;
export function beobachteWartende(fn) { zuhoerer.add(fn); return () => zuhoerer.delete(fn); }

/** Kennung und Saison festlegen, BEVOR zum ersten Mal gesendet wird. */
export const alsAuftrag = (daten) => ({ saison: getCurrentFifaVersion(), am: new Date().toISOString(), ...daten, vorgang: neuerVorgang() });

export function stelleAn(auftrag) {
  speichere([...lade().filter((w) => w.auftrag.vorgang !== auftrag.vorgang),
    { auftrag, am: new Date().toISOString(), fehler: null }]);
}

export function verwerfe(vorgang) {
  speichere(lade().filter((w) => w.auftrag.vorgang !== vorgang));
}

let laeuft = null;

/**
 * Der Reihe nach senden. Die Reihenfolge zaehlt: was das Konto hergibt,
 * haengt vom Spiel davor ab. Deshalb wartet nach einem Fehler auch der Rest.
 * @param {(auftrag: object, ergebnis: object) => void} [gesendet]
 * @param {{auchFehler?: boolean}} [wie] auchFehler: auf ausdruecklichen Wunsch
 * @returns {Promise<number>} wie viele ankamen
 */
export function sendeWartende(gesendet, { auchFehler = false } = {}) {
  laeuft ??= einTab(async () => {
    let n = 0;
    for (const w of lade()) {
      if (w.fehler && !auchFehler) break;
      try {
        const ergebnis = await MatchBusinessLogic.submitMatch(w.auftrag);
        verwerfe(w.auftrag.vorgang);
        n += 1;
        gesendet?.(w.auftrag, ergebnis);
      } catch (e) {
        // Kein Netz oder abgelaufene Anmeldung: spaeter noch einmal.
        if (!e.netz && !/nicht angemeldet/i.test(e.message)) {
          speichere(lade().map((x) => (x.auftrag.vorgang === w.auftrag.vorgang ? { ...x, fehler: e.message } : x)));
        }
        break;
      }
    }
    return n;
  }).finally(() => { laeuft = null; });
  return laeuft;
}

/** Zwei offene Fenster teilen sich den Speicher. Senden soll nur eines. */
function einTab(fn) {
  if (!globalThis.navigator?.locks) return fn();
  return navigator.locks.request('fusta-warteschlange', async () => {
    bild = lade();
    return fn();
  });
}
