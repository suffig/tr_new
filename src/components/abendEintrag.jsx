import { entferne, erfasseSofort, ladeLokal } from '../utils/abende';
import { nurOffene } from '../utils/abendAbschluss';
import { feiere } from '../utils/feedback';
import { meldeEingetragen } from './rueckgaengig';

const NAME = { alexander: 'Alexander', philip: 'Philip' };
const WAS = { bier: 'Bier', shot20: 'Shot', shot40: 'Shot', schnaps: 'Schnaps' };

/** Wie viele Schnäpse sich die beiden vorgenommen haben. Gilt je Gerät. */
export function schnapsZiel() {
  try {
    const n = JSON.parse(localStorage.getItem('schnapsZiel') || 'null');
    return Number.isFinite(n) ? n : 18;
  } catch { return 18; }
}
const schnaepse = () => nurOffene(ladeLokal()).filter((e) => e.art === 'schnaps').length;

/**
 * Getränke eintragen, mit „Rückgängig" in der Meldung. Für beide zugleich ist
 * es ein Eintrag je Person, zurückgenommen werden dann auch beide.
 */
export function trageGetraenkEin(personen, art, datum = null) {
  const vorher = schnaepse();
  const neu = personen.map((person) => erfasseSofort({ person, art, datum }).ereignis);
  meldeEingetragen(
    `${WAS[art]} für ${personen.length > 1 ? 'beide' : NAME[personen[0]]}`,
    () => { neu.forEach(entferne); }, { duration: 4000 },
  );
  const ziel = schnapsZiel();
  const jetzt = schnaepse();
  if (art === 'schnaps' && vorher < ziel && jetzt >= ziel) {
    feiere([{ titel: 'Schnapsziel erreicht', zusatz: `${jetzt} von ${ziel}. Prost!` }]);
  }
}
