import Icon from '../../../icons/Icon';
import { TEAM_COLORS, tc } from './daten';

export default function Aufstellung({
  subState, setSubState, setShowBulk, showBulk, data, setBulkTeam, bulkTeam, bulkInput,
  setBulkInput, bulkAddPlayers, setNewPl, newPl, addPlayer, setTeamField, editingPl,
  setEditingPl, saveEditPl, completeSub, startSub, toggleActive, removePlayer,
}) {
  return (
    <div className="space-y-5">
      {subState && (
        <div className="bg-system-yellow/10 border border-system-yellow/25 rounded-2xl p-3 text-center">
          <p className="font-bold text-system-yellow text-sm inline-flex items-center gap-1.5"><Icon name="swap" size={14} strokeWidth={2.2} /> Einwechslung – wähle den eingewechselten Spieler:</p>
          <button onClick={() => setSubState(null)} className="text-xs text-system-yellow mt-1 underline">Abbrechen</button>
        </div>
      )}

      {/* Add player form */}
      <div className="bg-bg-elevated border border-border-light rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="karten-titel inline-flex items-center gap-1.5"><Icon name="plus" size={15} strokeWidth={2.2} /> Spieler hinzufügen</h3>
          <button onClick={() => setShowBulk(v => !v)}
            className={`inline-flex items-center justify-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg font-semibold border transition-all ${showBulk ? 'bg-system-purple/15 text-system-purple border-system-purple/45' : 'bg-bg-tertiary text-text-tertiary border-border-light'}`}>
            <Icon name="clipboard" size={14} strokeWidth={2.2} /> Bulk
          </button>
        </div>
        {showBulk ? (
          <div className="space-y-2">
            <div className="flex gap-2 mb-2">
              {['home','away'].map(tid => {
                const color = tc(data.teams[tid].color);
                return (
                  <button key={tid} onClick={() => setBulkTeam(tid)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all border-2 ${bulkTeam===tid ? `${color.hdr} text-white border-transparent` : 'bg-bg-tertiary text-text-secondary border-border-light'}`}>
                    {data.teams[tid].name}
                  </button>
                );
              })}
            </div>
            <textarea
              value={bulkInput}
              onChange={e => setBulkInput(e.target.value)}
              placeholder={"Spieler eingeben – einer pro Zeile:\nMüller\n#9 Lewandowski\n#10 Messi"}
              rows={6}
              className="w-full border border-border-medium rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-system-purple font-mono resize-none"
            />
            <p className="text-[0.625rem] text-text-tertiary">Format: Name oder #Nr Name (Komma oder Zeilenumbruch als Trenner)</p>
            <div className="flex gap-2">
              <button onClick={bulkAddPlayers}
                className="flex-1 inline-flex items-center justify-center gap-1.5 bg-system-purple hover:bg-system-purple active:scale-95 text-white font-bold text-sm py-2.5 rounded-xl transition-all">
                <Icon name="check" size={15} strokeWidth={2.4} /> Alle hinzufügen ({bulkInput.split(/[\n,]/).filter(l=>l.trim()).length})
              </button>
              <button onClick={() => { setShowBulk(false); setBulkInput(''); }}
                className="px-4 py-2.5 rounded-xl bg-bg-tertiary text-text-secondary border border-border-light text-sm">Abbrechen</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-2 mb-3">
              {['home','away'].map(tid => {
                const color = tc(data.teams[tid].color);
                return (
                  <button key={tid} onClick={() => setNewPl(p => ({ ...p, teamId: tid }))}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all border-2 ${newPl.teamId===tid ? `${color.hdr} text-white border-transparent` : 'bg-bg-tertiary text-text-secondary border-border-light'}`}>
                    {data.teams[tid].name}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input value={newPl.number} onChange={e => setNewPl(p => ({ ...p, number: e.target.value }))}
                placeholder="#" className="w-14 border border-border-medium rounded-xl px-2 py-2.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-system-blue" />
              <input value={newPl.name} onChange={e => setNewPl(p => ({ ...p, name: e.target.value }))}
                onKeyDown={e => e.key==='Enter' && addPlayer()}
                placeholder="Spielername…" className="flex-1 min-w-0 border border-border-medium rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-system-blue" />
              <button onClick={addPlayer}
                className="bg-system-blue hover:bg-system-blue active:scale-95 text-white px-4 rounded-xl font-bold text-xl transition-all">+</button>
            </div>
          </>
        )}
      </div>

      {/* Teams */}
      {['home','away'].map(teamId => {
        const team    = data.teams[teamId];
        const color   = tc(team.color);
        const active   = team.players.filter(p => p.active);
        const inactive = team.players.filter(p => !p.active);
        return (
          <div key={teamId} className="bg-bg-elevated border border-border-light rounded-2xl overflow-hidden shadow-sm">
            {/* Header + color picker */}
            <div className={`${color.hdr} p-3`}>
              <div className="flex items-center gap-2 mb-2">
                <input value={team.name} onChange={e => setTeamField(teamId,'name',e.target.value)}
                  className="flex-1 bg-white/20 text-white font-bold rounded-lg px-2 py-1 text-sm focus:outline-none focus:bg-bg-elevated placeholder-white/60" placeholder="Teamname…" />
                <span className="text-white/80 text-xs font-semibold">{active.length}/11</span>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {Object.values(TEAM_COLORS).map(tc2 => (
                  <button key={tc2.key} onClick={() => setTeamField(teamId,'color',tc2.key)}
                    title={tc2.label}
                    className={`w-5 h-5 rounded-full border-2 transition-all ${tc2.dot} ${team.color===tc2.key ? 'border-white scale-125 shadow' : 'border-white/30 opacity-70'}`} />
                ))}
              </div>
            </div>

            <div className="p-3 space-y-1.5">
              <p className="text-xs font-semibold text-text-tertiary uppercase tracking-wide">Startelf ({active.length})</p>
              {!active.length && <p className="text-xs text-text-tertiary italic">Noch keine aktiven Spieler</p>}
              {active.map(pl => {
                const isEditing = editingPl?.id===pl.id && editingPl.teamId===teamId;
                const isSubOut  = subState?.teamId===teamId && subState.outId===pl.id;
                return (
                  <div key={pl.id} className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border ${isSubOut ? 'panel-yellow' : 'panel-gray'}`}>
                    {isEditing ? (
                      <>
                        <input value={editingPl.number} onChange={e => setEditingPl(ep => ({ ...ep, number: e.target.value }))}
                          className="w-10 border border-border-medium rounded text-xs text-center px-1 py-1" placeholder="#" />
                        <input value={editingPl.name} onChange={e => setEditingPl(ep => ({ ...ep, name: e.target.value }))}
                          onKeyDown={e => { if(e.key==='Enter') saveEditPl(); if(e.key==='Escape') setEditingPl(null); }}
                          className="flex-1 border border-border-medium rounded text-sm px-2 py-1" autoFocus />
                        <button onClick={saveEditPl} aria-label="Speichern" className="text-system-green p-1"><Icon name="check" size={16} strokeWidth={2.6} /></button>
                        <button onClick={() => setEditingPl(null)} aria-label="Abbrechen" className="text-text-tertiary p-1"><Icon name="x" size={16} strokeWidth={2.2} /></button>
                      </>
                    ) : (
                      <>
                        {pl.number && <span className={`text-[0.6875rem] font-bold px-1.5 py-0.5 rounded-full border ${color.badge}`}>#{pl.number}</span>}
                        <span className="flex-1 text-sm font-medium text-text-primary">{pl.name}</span>
                        {subState?.teamId===teamId && !isSubOut ? (
                          <button onClick={() => completeSub(pl.id)} className="text-xs bg-system-green text-white px-2 py-1 rounded-lg font-semibold inline-flex items-center gap-1"><Icon name="chevronUp" size={12} strokeWidth={2.2} /> Rein</button>
                        ) : (
                          <>
                            <button onClick={() => startSub(teamId, pl.id)} title="Auswechseln" aria-label="Auswechseln" className="text-system-orange p-1"><Icon name="swap" size={16} strokeWidth={2.2} /></button>
                            <button onClick={() => setEditingPl({ teamId, id: pl.id, name: pl.name, number: pl.number||'' })} aria-label="Bearbeiten" className="text-text-tertiary p-1"><Icon name="edit" size={16} strokeWidth={2.2} /></button>
                            <button onClick={() => toggleActive(teamId, pl.id)} title="Bank" aria-label="Auf die Bank" className="text-system-yellow p-1"><Icon name="undo" size={16} strokeWidth={2.2} /></button>
                            <button onClick={() => { if(window.confirm(`${pl.name} löschen?`)) removePlayer(teamId, pl.id); }} aria-label="Löschen" className="text-system-red p-1"><Icon name="trash" size={16} strokeWidth={2.2} /></button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                );
              })}

              {inactive.length > 0 && (
                <>
                  <p className="text-xs font-semibold text-text-tertiary uppercase tracking-wide mt-3">Bank ({inactive.length})</p>
                  {inactive.map(pl => (
                    <div key={pl.id} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-dashed border-border-light bg-bg-tertiary opacity-60">
                      {pl.number && <span className="text-xs text-text-tertiary">#{pl.number}</span>}
                      <span className="flex-1 text-sm text-text-tertiary line-through">{pl.name}</span>
                      {subState?.teamId===teamId ? (
                        <button onClick={() => completeSub(pl.id)} className="text-xs bg-system-green text-white px-2 py-1 rounded-lg font-semibold inline-flex items-center gap-1"><Icon name="chevronUp" size={12} strokeWidth={2.2} /> Rein</button>
                      ) : (
                        <>
                          <button onClick={() => toggleActive(teamId, pl.id)} aria-label="Einwechseln" className="text-system-green p-1"><Icon name="play" size={16} strokeWidth={2.2} /></button>
                          <button onClick={() => { if(window.confirm(`${pl.name} löschen?`)) removePlayer(teamId, pl.id); }} aria-label="Löschen" className="text-system-red p-1"><Icon name="trash" size={16} strokeWidth={2.2} /></button>
                        </>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
