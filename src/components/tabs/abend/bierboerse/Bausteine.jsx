import { useState } from 'react';
import { createPortal } from 'react-dom';
import useModal from '../../../../hooks/useModal';
import Icon from '../../../icons/Icon';

/**
 * Note 0–10 als Krüge statt als Zahl.
 *
 * Fünf Krüge zu je zwei Punkten: voll, halb oder leer. Eine 7 liest sich als
 * "drei volle und ein halber" — das erfasst man schneller als eine Ziffer,
 * und beim Vergleich zweier Biere sieht man den Unterschied sofort.
 */
export function Kruege({ note, groesse = 14 }) {
  if (note == null) return <span className="text-caption2 text-text-tertiary">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5" title={`${note} von 10`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const anteil = Math.max(0, Math.min(1, note / 2 - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: groesse, height: groesse }}>
            <Icon name="beer" size={groesse} strokeWidth={2}
                  className="absolute inset-0 text-text-tertiary/35" />
            {anteil > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${anteil * 100}%` }}>
                <Icon name="beer" size={groesse} strokeWidth={2.2} className="text-system-yellow" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function NotenWahl({ wert, onChange, farbe, beschriftung = 'Note' }) {
  return (
    <div className="flex flex-wrap gap-1">
      {[...Array(11).keys()].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(wert === n ? null : n)}
          className={`w-8 h-8 rounded-lg text-caption1 font-bold transition-colors num-tabular ${
            wert === n ? `${farbe} bg-bg-elevated ring-2 ring-current` : 'bg-bg-tertiary text-text-secondary'
          }`}
          aria-label={`${beschriftung} ${n}`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/**
 * Dialog — als Portal an document.body, nicht an Ort und Stelle.
 *
 * Ein hoeherer z-index allein reicht NICHT: der Tab-Inhalt steckt in
 * `.tab-transition`, und die Klasse setzt `will-change: opacity`. Das erzeugt
 * einen eigenen Stapelkontext. Jeder z-index darin — auch z-[70] — gilt nur
 * INNERHALB dieses Kontexts, und der Kontext selbst liegt im DOM vor der
 * unteren Navigation (z-50). Der Dialog landete dadurch zwangslaeufig
 * darunter, egal wie hoch die Zahl war.
 *
 * Das Portal haengt den Dialog direkt an body und umgeht damit jeden
 * Stapelkontext der Vorfahren. Zusaetzlich haelt der Inhalt unten Abstand zur
 * Navigation, damit der Absende-Knopf auch bei kurzem Bildschirm frei liegt.
 */
export function Modal({ titel, onSchliessen, children }) {
  useModal(onSchliessen);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center modal-schleier p-0 sm:p-4"
         onClick={onSchliessen} role="dialog" aria-modal="true" aria-label={titel}>
      <div className="bg-bg-secondary w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[88dvh] overflow-y-auto"
           onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-bg-secondary px-4 py-3 border-b border-border-light flex items-center justify-between z-10">
          <h3 className="karten-titel">{titel}</h3>
          <button onClick={onSchliessen} className="w-8 h-8 rounded-full bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                  aria-label="Schließen">
            <Icon name="x" size={16} strokeWidth={2.4} />
          </button>
        </div>
        {/* Der untere Abstand haelt den Absende-Knopf von der Systemleiste
            und der App-Navigation frei. */}
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">{children}</div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Auswahl aus dem Bekannten — oder etwas Neues eintippen.
 *
 * Eine reine Liste liesse nichts Neues zu, ein reines Textfeld erzeugt drei
 * Schreibweisen derselben Brauerei. Deshalb beides: die Liste zeigt, was es
 * schon gibt, „+ Neu" macht daraus ein Textfeld.
 *
 * Ein Wert, der (noch) nicht in der Liste steht — etwa beim Bearbeiten eines
 * alten Eintrags —, oeffnet das Feld von selbst. Sonst waere er beim
 * Speichern still verschwunden, weil die Auswahl ihn nicht kennt.
 */
export function AuswahlMitNeu({ label, wert, onChange, vorhandene, platzhalter }) {
  const kenntWert = !wert || vorhandene.includes(wert);
  const [frei, setFrei] = useState(!kenntWert);

  return (
    <label className="block">
      <span className="text-footnote text-text-secondary flex items-center gap-1.5">
        {label}
        <button type="button"
                onClick={() => { setFrei((f) => !f); if (!frei) onChange(''); }}
                className="text-caption2 text-system-blue">
          {frei ? 'Liste' : '+ Neu'}
        </button>
      </span>
      {frei ? (
        <input value={wert} onChange={(e) => onChange(e.target.value)}
               placeholder={platzhalter} autoComplete="off"
               className="form-input w-full mt-1" />
      ) : (
        <select value={wert} onChange={(e) => onChange(e.target.value)}
                className="form-input w-full mt-1">
          <option value="">—</option>
          {vorhandene.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      )}
    </label>
  );
}
