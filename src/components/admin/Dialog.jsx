import { createPortal } from 'react-dom';
import Icon from '../icons/Icon';
import useModal from '../../hooks/useModal';
import TeamLogo from '../TeamLogo';
import { getTeamDisplay, getTeamShort } from '../../constants/teams';

/** Rahmen für die Formulare der Verwaltung: unten angedockt, Kopf bleibt stehen. */
export default function Dialog({ titel, onClose, gesperrt = false, children }) {
  useModal(() => { if (!gesperrt) onClose(); });
  return createPortal(
    <div className="fixed inset-0 modal-schleier z-[60] flex items-end sm:items-center justify-center sm:p-4"
         role="dialog" aria-modal="true" aria-label={titel} data-ohne-schnellerfassung>
      <div className="bg-bg-primary border border-border-light w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl modal-content overflow-y-auto"
           style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - 1rem)' }}>
        <div className="flex items-center justify-between px-5 py-3 sticky top-0 bg-bg-primary z-10 border-b border-separator">
          <h2 className="text-lg font-bold text-text-primary">{titel}</h2>
          <button type="button" onClick={onClose} disabled={gesperrt} aria-label="Schließen"
                  className="w-10 h-10 rounded-full bg-bg-tertiary text-text-secondary flex items-center justify-center disabled:opacity-50">
            <Icon name="x" size={18} strokeWidth={2.2} />
          </button>
        </div>
        <div className="p-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Beschriftung über einem Feld. */
export function Feld({ label, hinweis, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-text-primary mb-1.5">{label}</span>
      {children}
      {hinweis && <span className="block text-caption1 text-text-tertiary mt-1">{hinweis}</span>}
    </label>
  );
}

/** Verein mit einem Tipp statt über ein Auswahlmenü. */
export function TeamWahl({ wert, onWahl, ehemalige = false, disabled }) {
  return (
    <div role="group" aria-label="Team">
      <span className="block text-sm font-medium text-text-primary mb-1.5">Team</span>
      <div className="flex gap-2">
        {['AEK', 'Real', ...(ehemalige ? ['Ehemalige'] : [])].map((t) => (
          <button key={t} type="button" onClick={() => onWahl(t)} disabled={disabled} aria-pressed={wert === t}
                  className={`flex-1 min-w-0 min-h-[48px] rounded-xl border font-semibold inline-flex items-center justify-center ${
                    ehemalige ? 'px-1 gap-1.5 text-footnote' : 'px-2 gap-2 text-sm'} ${
                    wert !== t ? 'bg-bg-tertiary border-transparent text-text-secondary'
                      : t === 'AEK' ? 'bg-system-blue/12 border-system-blue text-system-blue'
                        : t === 'Real' ? 'bg-system-red/12 border-system-red text-system-red'
                          : 'bg-bg-tertiary border-text-tertiary text-text-primary'}`}>
            {t !== 'Ehemalige' && <TeamLogo team={t} size={ehemalige ? 'xs' : 'sm'} className="flex-shrink-0" />}
            <span className="min-w-0 leading-tight">{ehemalige ? getTeamShort(t) : getTeamDisplay(t)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Speichern({ laeuft, disabled, children = 'Speichern' }) {
  return (
    <button type="submit" disabled={disabled || laeuft} className="btn-primary w-full min-h-[48px] disabled:opacity-50 disabled:cursor-not-allowed">
      {laeuft ? 'Speichern …' : children}
    </button>
  );
}
