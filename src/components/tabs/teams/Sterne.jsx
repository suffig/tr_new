import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import { fmtSterne, setRating, STERNE_STUFEN } from '../../../utils/fc26Catalog';

/** Fünf Sterne mit Zahl. Ohne Wertung steht das da. */
export function Sterne({ rating, national = false, size = 13 }) {
  if (rating == null) {
    return <span className="text-[0.6875rem] text-text-tertiary font-medium">{national ? 'Nationalteam' : 'Ohne Sterne'}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = Math.max(0, Math.min(1, rating - (i - 1)));
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <span className="absolute inset-0 text-border-medium"><Icon name="star" size={size} strokeWidth={2} /></span>
              {fill > 0 && (
                <span className="absolute inset-0 overflow-hidden text-system-yellow" style={{ width: `${fill * 100}%` }}>
                  <Icon name="starFilled" size={size} strokeWidth={0} />
                </span>
              )}
            </span>
          );
        })}
      </span>
      <span className="text-[0.6875rem] font-semibold text-text-secondary tabular-nums">
        {fmtSterne(rating)}<span className="sr-only"> Sterne</span>
      </span>
    </span>
  );
}

/** Alle Stufen zum Antippen. `ohne` bietet zusätzlich "Keine" an. */
export function SterneWahl({ wert, onWahl, ohne = false }) {
  const knopf = (r, inhalt) => (
    <button key={String(r)} type="button" onClick={() => onWahl(r)} aria-pressed={wert === r}
      aria-label={r == null ? 'Keine Sterne' : `${fmtSterne(r)} Sterne`}
      className={`btn-compact min-h-[2.5rem] rounded-lg text-sm font-semibold tabular-nums inline-flex items-center justify-center gap-1 ${
        r == null ? 'col-span-5' : ''} ${wert === r ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>
      {inhalt}
    </button>
  );
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Sterne">
      {STERNE_STUFEN.map((r) => knopf(r, (
        <>
          <Icon name="starFilled" size={11} strokeWidth={0} className={wert === r ? '' : 'text-system-yellow'} />
          {fmtSterne(r)}
        </>
      )))}
      {ohne && knopf(null, 'Keine Sterne')}
    </div>
  );
}

/** Sterne speichern und sagen, ob es beide sehen. */
export async function speichereSterne(name, rating) {
  const { ok } = await setRating(name, rating);
  const was = `${name}: ${rating == null ? 'keine Sterne' : `${fmtSterne(rating)}★`}`;
  if (ok) toast.success(`${was} gespeichert`);
  else toast.error(`${was} vorerst nur auf diesem Gerät. Wird nachgereicht, sobald die Datenbank antwortet.`, { duration: 6000 });
}
