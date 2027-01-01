import { useSyncExternalStore, useState } from 'react';
import { ausfallStand, beobachteAusfall } from '../utils/zwischenstand';

const netz = {
  hoere: (fn) => {
    window.addEventListener('online', fn);
    window.addEventListener('offline', fn);
    return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
  },
  da: () => navigator.onLine,
};

/**
 * Steht nur da, wenn etwas nicht stimmt — und sagt, wie alt die Zahlen sind.
 * Die Vorgaengerin war ein roter Punkt im Admin-Bereich, der ein /favicon.ico
 * abfragte, das es nicht gibt, und deshalb dauernd "offline" meldete.
 */
export default function Verbindungshinweis() {
  const online = useSyncExternalStore(netz.hoere, netz.da);
  const ausfall = useSyncExternalStore(beobachteAusfall, ausfallStand);
  const [laedt, setLaedt] = useState(false);
  if (online && !ausfall) return null;

  const stand = ausfall?.ts
    ? new Date(ausfall.ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : null;

  const nochmal = () => {
    setLaedt(true);
    window.dispatchEvent(new CustomEvent('fusta-refresh'));
    setTimeout(() => setLaedt(false), 1500);
  };

  return (
    <div role="status" className="flex-shrink-0 flex items-center justify-between gap-3 px-4 py-2 bg-system-orange/15 border-b border-system-orange/30">
      <p className="text-caption1 text-text-primary min-w-0">
        <span className="font-semibold">{online ? 'Daten nicht erreichbar.' : 'Keine Verbindung.'}</span>{' '}
        {stand ? `Du siehst den Stand vom ${stand}.` : ausfall ? 'Manches fehlt gerade.' : 'Du siehst den letzten geladenen Stand.'}
      </p>
      {online && (
        <button type="button" onClick={nochmal} disabled={laedt}
                className="flex-shrink-0 min-h-[2.25rem] px-3 rounded-lg bg-bg-elevated text-caption1 font-semibold text-text-primary disabled:opacity-60">
          {laedt ? 'Lädt…' : 'Neu laden'}
        </button>
      )}
    </div>
  );
}
