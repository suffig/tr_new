import { useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import { erstelleSicherung } from '../../../utils/sicherung';
import { heuteLokal } from '../../../utils/datum';
import Einspielen from './Einspielen';

/** Alle Daten als eine Datei. */
export default function SicherungTab() {
  const [laeuft, setLaeuft] = useState(false);
  const [datei, setDatei] = useState(null);
  const [gesichert, setGesichert] = useState(false);

  const erstellen = async () => {
    setLaeuft(true);
    try {
      const inhalt = await erstelleSicherung();
      const f = new File([JSON.stringify(inhalt, null, 1)], `90proof-sicherung-${heuteLokal()}.json`, { type: 'application/json' });
      setDatei({ f, zeilen: inhalt.zeilen, spiele: inhalt.tabellen.matches?.length || 0 });
    } catch (e) {
      toast.error(`Keine Sicherung erstellt: ${e.message}`, { duration: 8000 });
    } finally {
      setLaeuft(false);
    }
  };

  // Eigener Tipp: das iPhone erlaubt Teilen nur direkt auf einen Tipp hin,
  // nach dem Laden waere es dafuer zu spaet.
  const sichern = async () => {
    try {
      if (navigator.canShare?.({ files: [datei.f] })) { await navigator.share({ files: [datei.f] }); setGesichert(true); return; }
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(datei.f);
    const a = document.createElement('a');
    a.href = url;
    a.download = datei.f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setGesichert(true);
  };

  return (
    <div className="p-4 pb-24 mobile-safe-bottom space-y-3">
      <div className="modern-card space-y-4">
        <p className="text-sm text-text-secondary">
          Packt alles aus der Datenbank in eine Datei: Spiele, Spieler, Geld, Sperren, Duelle und Abende aus allen Saisons.
        </p>
        {!datei ? (
          <button type="button" onClick={erstellen} disabled={laeuft} className="btn-primary w-full min-h-[48px] disabled:opacity-50">
            {laeuft ? 'Wird erstellt …' : 'Sicherung erstellen'}
          </button>
        ) : (
          <>
            <p className="text-sm text-text-primary inline-flex items-start gap-2">
              <Icon name="check" size={18} strokeWidth={2.4} className="text-system-green flex-shrink-0" />
              <span>Fertig: {datei.zeilen.toLocaleString('de-DE')} Einträge, davon {datei.spiele.toLocaleString('de-DE')} Spiele.</span>
            </p>
            <button type="button" onClick={sichern} className="btn-primary w-full min-h-[48px]">Datei sichern</button>
          </>
        )}
      </div>
      <Einspielen gesichert={gesichert} sicherungLaeuft={laeuft} sichereJetzt={datei ? sichern : erstellen} sichernBereit={!!datei} />
      <p className="px-1 text-caption1 text-text-tertiary">
        Die Datei enthält alle eure Zahlen lesbar.
      </p>
    </div>
  );
}
