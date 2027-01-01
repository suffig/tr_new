import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import toast from 'react-hot-toast';
import { legeVorratAn } from '../hooks/useSupabase';
import { useIchBin } from '../hooks/useIchBin';
import { getTeamShort } from '../constants/teams';
import { beobachteWartende, sendeWartende, verwerfe, wartende } from '../utils/warteschlange';
import { meldeNeuesSpiel } from '../utils/melden';

const kurz = (a) => `${getTeamShort('AEK')} ${a.goalsa}:${a.goalsb} ${getTeamShort('Real')}`;

/** Spiele, die auf diesem Geraet liegen und noch nicht in der Datenbank stehen. */
export default function Wartende() {
  const liste = useSyncExternalStore(beobachteWartende, wartende);
  const { darfEintragen } = useIchBin();
  const [laeuft, setLaeuft] = useState(false);

  const sende = useCallback(async (auchFehler = false) => {
    setLaeuft(true);
    try {
      const n = await sendeWartende((auftrag, ergebnis) => {
        if (ergebnis.warnungen.length) {
          toast.error(`${kurz(auftrag)} steht, aber nicht alles wurde gebucht: ${ergebnis.warnungen.join(' · ')}`, { duration: 15000 });
        }
        if (!auftrag.editId) meldeNeuesSpiel(auftrag, ergebnis.matchId);
      }, { auchFehler });
      if (n) toast.success(n === 1 ? 'Wartendes Spiel nachgetragen' : `${n} wartende Spiele nachgetragen`);
      else if (auchFehler && !wartende()[0]?.fehler) toast.error('Immer noch keine Verbindung.');
    } finally { setLaeuft(false); }
  }, []);

  useEffect(() => {
    if (!darfEintragen) return undefined;
    // Nicht im Gedraenge des Starts.
    const spaeter = setTimeout(legeVorratAn, 2500);
    window.addEventListener('fifaVersionChanged', legeVorratAn);
    return () => { clearTimeout(spaeter); window.removeEventListener('fifaVersionChanged', legeVorratAn); };
  }, [darfEintragen]);

  useEffect(() => {
    if (!darfEintragen) return undefined;
    const los = () => { if (wartende().length && document.visibilityState !== 'hidden') sende(); };
    los();
    // "online" meldet sich auch mal nicht, etwa bei schlechtem statt keinem Netz.
    const takt = setInterval(los, 60_000);
    window.addEventListener('online', los);
    document.addEventListener('visibilitychange', los);
    return () => {
      clearInterval(takt);
      window.removeEventListener('online', los);
      document.removeEventListener('visibilitychange', los);
    };
  }, [darfEintragen, sende]);

  if (!liste.length || !darfEintragen) return null;
  const erstes = liste[0];
  const knopf = 'flex-shrink-0 min-h-[2.25rem] px-3 rounded-lg bg-bg-elevated text-caption1 font-semibold disabled:opacity-60';

  return (
    <div role="status" className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-system-blue/15 border-b border-system-blue/30">
      <p className="text-caption1 text-text-primary min-w-0 flex-1">
        <span className="font-semibold">
          {erstes.fehler ? 'Nicht gesendet' : liste.length === 1 ? '1 Spiel wartet' : `${liste.length} Spiele warten`}:
        </span>{' '}
        {kurz(erstes.auftrag)}. {erstes.fehler || 'Wird gesendet, sobald das Netz da ist.'}
      </p>
      {erstes.fehler && (
        <button type="button" disabled={laeuft} className={`${knopf} text-system-red`}
                onClick={() => { if (window.confirm(`${kurz(erstes.auftrag)} vom ${new Date(erstes.auftrag.date).toLocaleDateString('de-DE')} verwerfen? Das Spiel ist dann weg.`)) verwerfe(erstes.auftrag.vorgang); }}>
          Verwerfen
        </button>
      )}
      <button type="button" disabled={laeuft} onClick={() => sende(true)} className={`${knopf} text-text-primary`}>
        {laeuft ? 'Sendet…' : 'Senden'}
      </button>
    </div>
  );
}
