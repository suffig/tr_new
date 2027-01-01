import Icon from '../../../icons/Icon';
import { pc, tc } from './daten';

export default function Auslosung({ allActivePlayers, takenIds, drawAll, data, removeFromParticipant, drawOneFor, clearParticipant }) {
  return (
    <div className="space-y-5">
      <div className="panel-orange rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-1"><Icon name="dice" size={18} strokeWidth={2.2} className="text-system-orange" /><span className="font-bold text-system-orange">Spieler auslosen</span></div>
        <p className="text-sm text-system-orange mb-2">Mehrere Spieler pro Person möglich – einfach mehrmals auslosen.</p>
        <div className="flex gap-4 text-sm text-system-orange">
          <span>Aktive: <strong>{allActivePlayers().length}</strong></span>
          <span>Frei: <strong>{allActivePlayers().filter(p => !takenIds().has(p.id)).length}</strong></span>
        </div>
      </div>

      <button onClick={drawAll} disabled={!data.participants.length}
        className="inline-flex items-center justify-center gap-1.5 w-full py-4 bg-system-orange hover:opacity-90 active:scale-95 text-white font-bold text-base rounded-2xl shadow-lg border-b-4 border-system-orange disabled:opacity-40 transition-all">
        <Icon name="dice" size={15} strokeWidth={2.2} /> Alle neu auslosen (je 1 Spieler)
      </button>

      <div className="space-y-4">
        {!data.participants.length && <p className="text-center text-text-tertiary text-sm py-6">Erst Mitspieler im Setup anlegen!</p>}
        {data.participants.map(p => {
          const c = pc(p);
          const assigned = data.assignments[p.id] || [];
          return (
            <div key={p.id} className={`rounded-2xl overflow-hidden ${c.panel}`}>
              <div className={`${c.panel} border-0 rounded-none px-4 py-2.5 flex items-center gap-3`}>
                <div className={`w-2.5 h-2.5 rounded-full ${c.dot}`} />
                <span className={`font-bold text-sm ${c.text} flex-1`}>{p.name}</span>
                <span className="text-xs text-text-tertiary bg-bg-elevated px-2 py-0.5 rounded-full">{assigned.length} Spieler</span>
              </div>
              <div className="bg-bg-elevated px-4 py-3 space-y-2">
                {assigned.map(a => {
                  const tColor = tc(a.teamColor || 'blue');
                  return (
                    <div key={a.playerId} className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border ${tColor.badge}`}>
                      <div className={`w-2 h-2 rounded-full ${tColor.dot} flex-shrink-0`} />
                      <span className="flex-1 text-sm font-semibold">
                        {a.playerNumber ? `#${a.playerNumber} ` : ''}{a.playerName}
                      </span>
                      <span className="text-xs text-text-tertiary">{a.teamName}</span>
                      <button onClick={() => removeFromParticipant(p.id, a.playerId)} aria-label="Entfernen" className="text-text-tertiary hover:text-system-red px-1"><Icon name="x" size={12} strokeWidth={2.4} /></button>
                    </div>
                  );
                })}
                {!assigned.length && <p className="text-xs text-text-tertiary italic">Noch kein Spieler zugewiesen</p>}
                <div className="flex gap-2 pt-1">
                  <button onClick={() => drawOneFor(p.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-system-orange/10 hover:bg-system-orange/15 active:scale-95 text-system-orange text-sm font-semibold px-3 py-2 rounded-xl border border-system-orange/25 transition-all">
                    <Icon name="dice" size={14} strokeWidth={2.2} /> Spieler hinzulosen
                  </button>
                  {assigned.length > 0 && (
                    <button onClick={() => clearParticipant(p.id)}
                      className="inline-flex items-center justify-center gap-1.5 text-xs text-text-tertiary hover:text-system-red px-3 py-2 rounded-xl border border-border-light transition-all">
                      Alle <Icon name="x" size={12} strokeWidth={2.2} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Player pool */}
      <div className="bg-bg-elevated border border-border-light rounded-2xl p-4">
        <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="chart" size={15} strokeWidth={2.2} />Spieler-Pool</h4>
        {['home','away'].map(tid => {
          const team = data.teams[tid]; const color = tc(team.color);
          const active = team.players.filter(p => p.active);
          return (
            <div key={tid} className="mb-3 last:mb-0">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block mb-2 ${color.pill}`}>{team.name}</span>
              <div className="flex flex-wrap gap-1.5">
                {active.map(pl => {
                  const taken = takenIds().has(pl.id);
                  return (
                    <span key={pl.id} className={`text-xs px-2 py-1 rounded-full border font-medium ${taken ? 'bg-bg-tertiary text-text-tertiary border-border-light line-through' : color.badge}`}>
                      {pl.number ? `#${pl.number} ` : ''}{pl.name}
                    </span>
                  );
                })}
                {!active.length && <span className="text-xs text-text-tertiary italic">Keine Spieler</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
