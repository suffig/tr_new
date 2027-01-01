import Icon from '../../../icons/Icon';
import TeamLogo from '../../../TeamLogo';
import ZahlFeld from '../../../ZahlFeld';
import { SEITEN } from './gemeinsam';

export default function Schnapsziel({
  total, target, rest, editingSchnapsTarget, schnapsTargetInput, setSchnapsTargetInput,
  applySchnapsTarget, setEditingSchnapsTarget, schnapsShotsData, skala, managers, undoShot,
  addSchnapShot, addSchnapShotToBoth,
}) {
  return (
    <div className="modern-card">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="stat-display num-tabular text-[2.5rem] leading-none text-text-primary">
            <span key={total} className="zahl-sprung">{total}</span>
            <span className="text-title3 text-text-tertiary"> / {target}</span>
          </div>
          <div className={`text-caption1 mt-1 font-medium ${rest > 0 ? 'text-text-secondary' : 'text-system-green'}`}>
            {rest > 0 ? `noch ${rest} bis zum Ziel` : rest === 0 ? 'Ziel erreicht' : `Ziel erreicht, ${-rest} darüber`}
          </div>
        </div>
        {editingSchnapsTarget ? (
          <div className="flex items-center gap-1.5">
            <ZahlFeld
              ganzzahl
              wert={schnapsTargetInput}
              onChange={setSchnapsTargetInput}
              onKeyDown={e => { if (e.key === 'Enter') applySchnapsTarget(); if (e.key === 'Escape') setEditingSchnapsTarget(false); }}
              className="w-16 text-center border border-system-orange/45 rounded-lg px-1 py-0.5 text-sm font-bold text-system-orange bg-bg-elevated focus:outline-none focus:ring-2 focus:ring-system-orange"
              autoFocus
            />
            <button onClick={applySchnapsTarget} aria-label="Ziel übernehmen"
                    className="btn-compact w-9 h-9 rounded-lg bg-system-orange text-white inline-flex items-center justify-center">
              <Icon name="check" size={14} strokeWidth={3} />
            </button>
            <button onClick={() => setEditingSchnapsTarget(false)} aria-label="Abbrechen"
                    className="btn-compact w-9 h-9 rounded-lg bg-bg-tertiary text-text-secondary inline-flex items-center justify-center">
              <Icon name="x" size={14} strokeWidth={2.4} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setSchnapsTargetInput(String(target)); setEditingSchnapsTarget(true); }}
            className="btn-compact inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-bg-tertiary text-caption1 font-medium text-text-secondary">
            Ziel {target}
            <Icon name="edit" size={12} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {/* Wer wie viel, und wie weit noch — in einem Balken. */}
      <div className="flex h-2.5 rounded-full overflow-hidden bg-bg-tertiary mb-4" aria-hidden="true">
        {SEITEN.map((s) => (
          <div key={s.key} className={`${s.voll} transition-[width] duration-500`}
               style={{ width: `${(schnapsShotsData[s.key] / skala) * 100}%` }} />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {SEITEN.map((s) => {
          const name = managers[s.team].name;
          const zahl = schnapsShotsData[s.key];
          return (
            <div key={s.key} className={`${s.panel} rounded-2xl p-3`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <TeamLogo team={s.team} size="xs" />
                <span className={`text-footnote font-semibold truncate ${s.text}`}>{name}</span>
              </div>
              <div className="flex items-center justify-between my-2">
                <span key={zahl} className={`zahl-sprung stat-display num-tabular text-[2.75rem] leading-none ${s.text}`}>{zahl}</span>
                <button onClick={() => undoShot(s.key)} disabled={zahl === 0}
                        aria-label={`Letzten Shot von ${name} zurücknehmen`}
                        className="btn-compact w-10 h-10 rounded-xl bg-bg-elevated text-text-secondary text-xl font-semibold
                                   flex items-center justify-center disabled:opacity-30">
                  −
                </button>
              </div>
              <button onClick={() => addSchnapShot(s.key)} aria-label={`Shot für ${name}`}
                      className={`w-full h-14 rounded-xl text-white text-title3 font-bold active:scale-95 transition-transform ${s.voll}`}>
                +1
              </button>
            </div>
          );
        })}
      </div>

      <button onClick={addSchnapShotToBoth} className="btn-secondary w-full mt-2.5">Beide +1</button>
    </div>
  );
}
