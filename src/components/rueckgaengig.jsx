import toast from 'react-hot-toast';
import { stelleWiederHer } from '../utils/papierkorb';

/** Zurueckholen mit Meldung. @returns {Promise<boolean>} */
export async function holeZurueck(ids) {
  const fehlt = [];
  let n = 0;
  try {
    for (const id of ids) { fehlt.push(...await stelleWiederHer(id)); n += 1; }
  } catch (e) {
    toast.error(`${n ? `${n} von ${ids.length} zurückgeholt. ` : ''}Nicht wiederhergestellt: ${e.message}`, { duration: 8000 });
    return false;
  }
  if (fehlt.length) toast('Zurückgeholt. Einen Spieler oder ein Konto von damals gibt es nicht mehr, diese Zahl blieb unverändert.', { duration: 8000 });
  else toast.success(n === 1 ? 'Wiederhergestellt' : `${n} Einträge wiederhergestellt`);
  return true;
}

/** "Gelöscht" mit Knopf. Ohne Papierkorb (db/35 fehlt) nur die Meldung. */
export function meldeGeloescht(text, ids) {
  const da = ids.filter((id) => id != null);
  if (!da.length) { toast.success(text); return; }
  toast(mitKnopf(text, () => { toast.dismiss('geloescht'); holeZurueck(da); }), { id: 'geloescht', duration: 9000 });
}

function mitKnopf(text, zurueck) {
  return (
    <span className="flex items-center gap-3">
      <span>{text}</span>
      <button type="button" className="btn-compact min-h-[2.25rem] px-3 rounded-lg bg-bg-tertiary font-semibold text-system-blue flex-shrink-0"
              onClick={zurueck}>
        Rückgängig
      </button>
    </span>
  );
}

/**
 * Nach einem Eintrag: was eingetragen wurde, und ein Knopf, der es
 * zuruecknimmt. Immer dieselbe Meldung, sonst stapeln sich bei fuenf
 * schnellen Tippern fuenf davon.
 */
export function meldeEingetragen(text, zurueck, { duration = 6000 } = {}) {
  const nimmZurueck = async () => {
    try {
      await zurueck();
      toast.success('Zurückgenommen', { id: 'eingetragen', duration: 2000 });
    } catch (e) {
      toast.error(`Nicht zurückgenommen: ${e?.message || e}`, { id: 'eingetragen', duration: 7000 });
    }
  };
  toast(mitKnopf(text, nimmZurueck), { id: 'eingetragen', duration });
}
