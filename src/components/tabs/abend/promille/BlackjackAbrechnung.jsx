import { useState } from 'react';
import toast from 'react-hot-toast';
import { useIchBin } from '../../../../hooks/useIchBin';
import { bucheSchuld, loescheBuchung } from '../../../../services/buchung';
import { entferne, erfasseSofort } from '../../../../utils/abende';
import { vorn, vorsprung } from '../../../../utils/blackjack';
import { heuteLokal } from '../../../../utils/datum';
import { markSelfInsert } from '../../../../utils/selfActivity';
import Dialog from '../../../admin/Dialog';
import { meldeEingetragen } from '../../../rueckgaengig';
import { euro } from './gemeinsam';

const TEAM = { alexander: 'AEK', philip: 'Real' };

/** Strich unter den Blackjack-Abend, auf Wunsch gleich als offene Rechnung. */
export default function BlackjackAbrechnung({ d, name, onClose }) {
  const { darfEintragen } = useIchBin();
  const [laeuft, setLaeuft] = useState(false);
  const sieger = vorn(d);
  const verlierer = sieger === 'alexander' ? 'philip' : 'alexander';
  const genau = Math.abs(vorsprung(d));
  // Die Finanzen rechnen in ganzen Euro.
  const ganze = Math.round(genau);

  const ziehe = (rechnung) => erfasseSofort({
    person: sieger || 'alexander', art: 'bj', menge: 0, info: { abrechnung: true, ...(rechnung ? { rechnung } : {}) },
  }).ereignis;

  const nurAbrechnen = () => {
    const strich = ziehe();
    meldeEingetragen('Blackjack abgerechnet', () => { entferne(strich); });
    onClose();
  };

  const mitRechnung = async () => {
    setLaeuft(true);
    try {
      const buchungen = await bucheSchuld({
        schuldner: TEAM[verlierer], betrag: ganze, info: `Blackjack: ${d.anzahl} ${d.anzahl === 1 ? 'Spiel' : 'Spiele'}`, date: heuteLokal(),
      });
      buchungen.forEach((b) => markSelfInsert('transactions', b.id));
      const strich = ziehe(ganze);
      const neuLaden = () => window.dispatchEvent(new CustomEvent('fusta-refresh'));
      neuLaden();
      meldeEingetragen(`${name[verlierer]} schuldet ${ganze} € aus Blackjack`, async () => {
        for (const b of buchungen) await loescheBuchung(b);
        entferne(strich);
        neuLaden();
      }, { duration: 9000 });
      onClose();
    } catch (e) {
      toast.error(`Rechnung nicht gebucht: ${e?.message || e}`, { duration: 7000 });
      setLaeuft(false);
    }
  };

  const verwerfen = () => {
    if (!window.confirm(`Alle ${d.anzahl} Spiele löschen? Sie fehlen dann auch im Verlauf.`)) return;
    d.spiele.forEach(entferne);
    onClose();
  };

  return (
    <Dialog titel="Blackjack abrechnen" onClose={onClose} gesperrt={laeuft}>
      <p className="text-title3 font-bold text-text-primary text-center">
        {sieger ? `${name[sieger]} gewinnt ${euro(genau)}` : 'Unentschieden'}
      </p>
      <p className="text-footnote text-text-secondary text-center mt-1">
        {name.alexander} {euro(d.alexander)}, {name.philip} {euro(d.philip)}, {d.anzahl} {d.anzahl === 1 ? 'Spiel' : 'Spiele'}
      </p>
      <div className="space-y-2 mt-5">
        {ganze > 0 && darfEintragen && (
          <>
            <button type="button" onClick={mitRechnung} disabled={laeuft} className="btn-primary w-full min-h-[3rem]">
              {laeuft ? 'Wird gebucht …' : `${ganze} € als offene Rechnung`}
            </button>
            <p className="text-caption1 text-text-tertiary text-center pb-1">
              {name[verlierer]} schuldet {name[sieger]} dann {ganze} € mehr, steht unter Finanzen.
              {ganze !== genau && ' Dort wird in ganzen Euro gerechnet.'}
            </p>
          </>
        )}
        <button type="button" onClick={nurAbrechnen} disabled={laeuft} className="btn-secondary w-full min-h-[3rem]">
          {ganze > 0 && darfEintragen ? 'Ohne Rechnung abschließen' : 'Abschließen'}
        </button>
        {ganze > 0 && !darfEintragen && (
          <p className="text-caption1 text-text-tertiary text-center">In die Finanzen übernehmen kann es nur {name.philip}.</p>
        )}
        <button type="button" onClick={verwerfen} disabled={laeuft} className="w-full min-h-[2.75rem] text-footnote font-medium text-system-red">
          Spiele löschen
        </button>
      </div>
    </Dialog>
  );
}
