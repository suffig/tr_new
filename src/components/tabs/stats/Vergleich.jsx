import { getTeamDisplay } from '../../../constants/teams';
import CountUp from '../../CountUp';
import Icon from '../../icons/Icon';
import TeamLogo from '../../TeamLogo';
import Formkette from './Formkette';

// Head-to-head season banner for the dashboard
export default function Vergleich({ headToHead, getCurrentStreak, recentForm }) {
  const h2h = headToHead;
  const total = h2h.totalMatches || 0;
  const current = getCurrentStreak();
  const decided = h2h.aekWins + h2h.realWins;
  const aekPct = decided > 0 ? Math.round((h2h.aekWins / decided) * 100) : 50;
  const realPct = 100 - aekPct;

  if (total === 0) {
    return (
      <div className="modern-card mb-2 text-center py-8">
        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center">
          <Icon name="scale" size={28} strokeWidth={1.6} />
        </div>
        <h4 className="karten-titel mb-1">Noch kein direkter Vergleich</h4>
        <p className="text-sm text-text-muted">Sobald Spiele erfasst sind, erscheint hier die Saison-Bilanz.</p>
      </div>
    );
  }

  return (
    <div className="modern-card mb-2 p-0 overflow-hidden">
      <div className="p-4 border-b border-border-light flex items-center justify-between">
        <h3 className="karten-titel inline-flex items-center gap-2">
          <Icon name="scale" size={18} strokeWidth={2.2} className="text-system-purple" />
          Direkter Vergleich
        </h3>
        <span className="text-xs text-text-tertiary">{total} {total === 1 ? 'Spiel' : 'Spiele'}</span>
      </div>

      <div className="p-5">
        {/* Wappen und Stand in einer Zeile, die Namen in einer eigenen
            darunter. Vorher standen die Namen unter den Wappen in einer
            w-24-Spalte — das sind genau 96 px, und "Dynamo Dresden" braucht
            100. Der grosse Spielstand in der Mitte laesst links und rechts
            auch bei flex-1 nicht mehr Platz; eine eigene Zeile schon: dort
            hat jeder Name die halbe Kartenbreite. */}
        <div className="flex items-center justify-between gap-3">
          <TeamLogo team="aek" size="lg" />
          <div className="text-center flex-shrink-0">
            <div className="stat-display text-[2.375rem] flex items-baseline justify-center gap-2">
              <CountUp value={h2h.aekWins} className="text-system-blue" />
              <span className="text-[1.375rem] font-semibold text-text-quaternary">:</span>
              <CountUp value={h2h.realWins} className="text-system-red" />
            </div>
            <div className="text-caption2 text-text-tertiary mt-1.5">Siege</div>
          </div>
          <TeamLogo team="real" size="lg" />
        </div>
        <div className="flex justify-between gap-3 mt-2">
          <span className="text-xs font-semibold text-system-blue truncate min-w-0">{getTeamDisplay('AEK')}</span>
          <span className="text-xs font-semibold text-system-red truncate min-w-0 text-right">{getTeamDisplay('Real')}</span>
        </div>

        {/* Win share bar */}
        <div className="mt-4 h-2 rounded-full overflow-hidden bg-bg-tertiary flex">
          <div className="bg-system-blue h-full transition-all" style={{ width: `${aekPct}%` }} />
          <div className="bg-system-red h-full transition-all" style={{ width: `${realPct}%` }} />
        </div>
        <div className="flex justify-between items-center text-caption2 text-text-tertiary mt-1">
          <span className="text-system-blue font-semibold num-tabular">{aekPct}%</span>
          <span className="num-tabular">Tore {h2h.aekGoals} : {h2h.realGoals}</span>
          <span className="text-system-red font-semibold num-tabular">{realPct}%</span>
        </div>

        {/* Current streak highlight */}
        {current.count >= 2 && current.team && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-system-orange/10 text-system-orange py-2 text-footnote font-semibold">
            <Icon name="zap" size={15} strokeWidth={2.4} />
            <span className="text-text-secondary">{getTeamDisplay(current.team)} – {current.count} Siege in Folge</span>
          </div>
        )}

        {/* Recent form */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-bg-tertiary rounded-xl p-3">
            <div className="text-[0.6875rem] text-text-tertiary mb-1.5">Form {getTeamDisplay('AEK')}</div>
            <Formkette form={recentForm.aek} />
          </div>
          <div className="bg-bg-tertiary rounded-xl p-3">
            <div className="text-[0.6875rem] text-text-tertiary mb-1.5">Form {getTeamDisplay('Real')}</div>
            <Formkette form={recentForm.real} />
          </div>
        </div>

      </div>
    </div>
  );
}
