import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import Kopierschritt from '../../admin/Kopierschritt';
import { ladeStaende, ladeStand } from '../../../utils/sicherung';

const TAG = 24 * 60 * 60 * 1000;
const wann = (d) => new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Die wöchentliche Sicherung in der Datenbank: einrichten, Stand sehen, einen davon zurückholen. */
export default function AutoSicherung({ onZurueckholen }) {
  // undefined: wird geladen, null: nicht eingerichtet
  const [staende, setStaende] = useState(undefined);
  const [fehler, setFehler] = useState(null);
  const [laeuft, setLaeuft] = useState(false);

  const laden = useCallback(async () => {
    setLaeuft(true);
    setFehler(null);
    try { setStaende(await ladeStaende()); } catch (e) { setFehler(e.message); }
    setLaeuft(false);
  }, []);
  useEffect(() => { laden(); }, [laden]);

  const holen = async (id) => {
    setLaeuft(true);
    try { onZurueckholen(await ladeStand(id)); } catch (e) { toast.error(`Nicht geladen: ${e.message}`); }
    setLaeuft(false);
  };
  const ueberfaellig = staende && (!staende.length || Date.now() - new Date(staende[0].erstellt) > 8 * TAG);
  const nochmal = (
    <button type="button" onClick={laden} disabled={laeuft} className="btn-primary w-full min-h-[3rem] disabled:opacity-50">
      {laeuft ? 'Wird geprüft …' : 'Noch einmal prüfen'}
    </button>
  );

  return (
    <section className="modern-card space-y-3">
      <div>
        <h2 className="karten-titel">Jede Woche von selbst</h2>
        <p className="text-footnote text-text-secondary mt-1">
          Montags früh sichert sich die Datenbank selbst und behält die letzten acht Stände.
        </p>
      </div>
      {fehler && <><p className="text-footnote text-system-red">Nicht geladen: {fehler}</p>{nochmal}</>}
      {!fehler && staende === undefined && <p className="text-footnote text-text-tertiary">Wird geladen …</p>}
      {!fehler && staende === null && (
        <>
          <Kopierschritt lade={() => import('../../../../db/38_automatische_sicherung.sql?raw')}>
            Noch nicht eingerichtet. SQL kopieren, in Supabase einfügen und auf „Run“ tippen. Die erste Sicherung entsteht dabei sofort.
          </Kopierschritt>
          {nochmal}
        </>
      )}
      {!fehler && ueberfaellig && (
        <p className="panel-orange rounded-xl p-3 text-footnote text-text-primary flex gap-2">
          <Icon name="warning" size={16} strokeWidth={2.2} className="text-system-orange flex-shrink-0 mt-0.5" />
          Seit über einer Woche kam keine dazu. In Supabase unter „Integrations“, „Cron“ steht, warum.
        </p>
      )}
      {!fehler && staende?.length > 0 && (
        <ul className="divide-y divide-separator">
          {staende.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-1.5">
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium text-text-primary">{wann(s.erstellt)}</span>
                <span className="block text-caption1 text-text-tertiary num-tabular">{s.zeilen.toLocaleString('de-DE')} Einträge</span>
              </span>
              <button type="button" onClick={() => holen(s.id)} disabled={laeuft} aria-label={`Stand vom ${wann(s.erstellt)} ansehen`}
                      className="btn-secondary btn-compact h-11 !px-3 !text-footnote disabled:opacity-50">
                Ansehen
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
