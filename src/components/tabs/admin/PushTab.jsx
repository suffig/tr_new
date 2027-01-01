import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import Kopierschritt from '../../admin/Kopierschritt';
import { hatAbo, pruefeEinrichtung, testePush } from '../../../utils/push';
import { enablePush, isPushSupported } from '../../../utils/notifications';

function Schritt({ nr, titel, fertig, children }) {
  return (
    <section className="modern-card space-y-3">
      <h2 className="karten-titel flex items-center gap-2.5">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-footnote font-bold ${fertig ? 'bg-system-green/15 text-system-green' : 'bg-bg-tertiary text-text-secondary'}`}>
          {fertig ? <Icon name="check" size={16} strokeWidth={2.6} /> : nr}
        </span>
        {titel}
        {fertig && <span className="sr-only">(erledigt)</span>}
      </h2>
      {!fertig && children}
    </section>
  );
}

/** Die drei Schritte bis zur Meldung bei geschlossener App, mit Stand je Schritt. */
export default function PushTab() {
  const [stand, setStand] = useState(null);
  const [fehler, setFehler] = useState(null);
  const [laeuft, setLaeuft] = useState(false);
  const [abo, setAbo] = useState(hatAbo);

  const pruefe = useCallback(async () => {
    setLaeuft(true);
    setFehler(null);
    try { setStand(await pruefeEinrichtung()); } catch (e) { setFehler(e.message); }
    setLaeuft(false);
  }, []);
  useEffect(() => { pruefe(); }, [pruefe]);

  const einschalten = async () => {
    setLaeuft(true);
    const erlaubt = await enablePush();
    setLaeuft(false);
    setAbo(hatAbo());
    if (!erlaubt) toast.error('Das Handy erlaubt der App keine Mitteilungen. Ändern kannst du das in den Einstellungen des Handys.', { duration: 7000 });
    else if (!hatAbo()) toast.error('Anmelden hat nicht geklappt. Bitte noch einmal versuchen.');
  };
  const testen = async () => {
    setLaeuft(true);
    try {
      const n = await testePush();
      if (n) toast.success('Unterwegs. Die Meldung sollte gleich erscheinen.');
      else toast.error('Kein Gerät erreicht. Push im Profil einmal aus- und wieder einschalten.', { duration: 6000 });
    } catch (e) { toast.error(`Nicht gesendet: ${e.message}`, { duration: 6000 }); }
    setLaeuft(false);
  };
  const serverBereit = stand?.tabelle && stand?.funktion;

  return (
    <div className="p-4 pb-24 mobile-safe-bottom space-y-3">
      {fehler && <p className="modern-card text-footnote text-system-red">Stand nicht geprüft: {fehler}</p>}
      <Schritt nr={1} titel="Tabellen anlegen" fertig={stand?.tabelle}>
        <Kopierschritt lade={() => import('../../../../db/36_push.sql?raw')}>
          SQL kopieren, in Supabase einfügen und auf „Run“ tippen.
        </Kopierschritt>
      </Schritt>
      <Schritt nr={2} titel="Versand einrichten" fertig={stand?.funktion}>
        <Kopierschritt was="Code" ziel="/functions" lade={() => import('../../../../supabase/functions/push/index.ts?raw')}>
          <ol className="list-decimal pl-5 space-y-1">
            <li>In Supabase eine neue Edge Function im Editor anlegen.</li>
            <li>Name genau: <strong className="text-text-primary">push</strong></li>
            <li>Den vorhandenen Text durch den kopierten Code ersetzen und veröffentlichen.</li>
            <li>In den Einstellungen der Function „Verify JWT“ ausschalten.</li>
          </ol>
        </Kopierschritt>
      </Schritt>
      {!serverBereit && (
        <button type="button" onClick={pruefe} disabled={laeuft} className="btn-primary w-full min-h-[48px] disabled:opacity-50">
          {laeuft ? 'Wird geprüft …' : 'Noch einmal prüfen'}
        </button>
      )}
      <Schritt nr={3} titel="Auf diesem Handy einschalten" fertig={serverBereit && abo}>
        {!isPushSupported() ? (
          <p className="text-footnote text-text-secondary">
            Dieser Browser kann keine Meldungen empfangen. Auf dem iPhone muss die App auf dem Home-Bildschirm liegen: in Safari auf Teilen, dann „Zum Home-Bildschirm“, und von dort öffnen.
          </p>
        ) : (
          <button type="button" onClick={einschalten} disabled={!serverBereit || laeuft} className="btn-primary w-full min-h-[48px] disabled:opacity-50">
            {serverBereit ? 'Einschalten' : 'Erst nach Schritt 1 und 2'}
          </button>
        )}
      </Schritt>
      {serverBereit && abo && (
        <button type="button" onClick={testen} disabled={laeuft} className="btn-primary w-full min-h-[48px] disabled:opacity-50">
          Testmeldung an mich
        </button>
      )}
      <p className="px-1 text-caption1 text-text-tertiary">
        Auf dem anderen Handy genügt danach der Schalter im Profil. Gemeldet werden Spiele, Anpfiff im Live-Modus, Buchungen und Duelle, immer nur dem anderen.
      </p>
    </div>
  );
}
