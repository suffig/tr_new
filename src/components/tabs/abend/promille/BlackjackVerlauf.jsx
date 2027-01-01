import { useEffect, useMemo, useState } from 'react';
import { ladeAlle } from '../../../../utils/abende';
import { bilanz, sitzungen, vorn, vorsprung } from '../../../../utils/blackjack';
import Kraefteverhaeltnis from '../../../Kraefteverhaeltnis';
import { euro } from './gemeinsam';

const FARBE = { alexander: 'text-system-blue', philip: 'text-system-red' };
const tag = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });

/** Wer liegt ueber alle Abende vorn? Abgerechnete und laufende zusammen. */
export default function BlackjackVerlauf({ name, protokollStand }) {
  const [daten, setDaten] = useState(null);
  const [alle, setAlle] = useState(false);
  useEffect(() => {
    let gilt = true;
    ladeAlle('bj').then((r) => { if (gilt) setDaten(r); });
    return () => { gilt = false; };
  }, [protokollStand]);

  const liste = useMemo(() => sitzungen(daten?.liste || []), [daten]);
  if (!liste.length) return null;
  const b = bilanz(liste);
  const gesamt = b.saldo > 0 ? 'alexander' : b.saldo < 0 ? 'philip' : null;
  const neueste = [...liste].reverse();

  return (
    <div className="modern-card" data-bj-verlauf>
      <h3 className="karten-titel">Alle Abende</h3>
      <p className={`text-callout font-bold mt-1 ${FARBE[gesamt] || 'text-text-secondary'}`}>
        {gesamt ? `${name[gesamt]} liegt insgesamt ${euro(Math.abs(b.saldo))} vorn` : 'Insgesamt Gleichstand'}
      </p>
      <Kraefteverhaeltnis
        label="Gewonnene Abende" zusatz={`${b.spiele} Spiele${b.remis ? `, ${b.remis}× unentschieden` : ''}`}
        aek={b.alexander} real={b.philip} aekName={name.alexander} realName={name.philip} />
      <div className="divide-y divide-border-light">
        {(alle ? neueste : neueste.slice(0, 5)).map((s) => {
          const wer = vorn(s);
          return (
            <div key={s.spiele[0].id} className="flex items-center gap-2 py-2 text-footnote">
              <span className="text-text-secondary num-tabular">{tag(s.spiele[0].datum)}</span>
              <span className="text-caption2 text-text-tertiary flex-1 truncate">
                {s.anzahl} {s.anzahl === 1 ? 'Spiel' : 'Spiele'}{!s.strich ? ', läuft' : s.strich.info?.rechnung ? ', als Rechnung' : ''}
              </span>
              <span className={`font-semibold num-tabular whitespace-nowrap ${FARBE[wer] || 'text-text-secondary'}`}>
                {wer ? `${name[wer]} +${euro(Math.abs(vorsprung(s)))}` : 'unentschieden'}
              </span>
            </div>
          );
        })}
      </div>
      {neueste.length > 5 && !alle && (
        <button type="button" onClick={() => setAlle(true)} className="w-full min-h-[2.75rem] text-footnote font-medium text-system-blue">
          Alle {neueste.length} zeigen
        </button>
      )}
      {daten && !daten.vollstaendig && (
        <p className="text-caption2 text-text-tertiary mt-1">Frühere Saisons fehlen ohne Verbindung.</p>
      )}
    </div>
  );
}
