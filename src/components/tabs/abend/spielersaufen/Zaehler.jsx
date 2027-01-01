import Icon from '../../../icons/Icon';
import { P_COLORS, pc, tc } from './daten';

export default function Zaehler({
  data, startGame, fmtElapsed, elapsed, totalShotsAll, setShowOverview, showOverview,
  mentionsFor, shotsFor, nextShotIn, shotFlash, addMention, undoMention, newGame, endGame,
}) {
  return (
    <div className="space-y-4">

      {/* ── Not started ── */}
      {!data.currentGame.active ? (
        <div className="bg-bg-elevated border border-border-light rounded-2xl p-5 text-center shadow-sm">
          <div className="mb-3 flex justify-center text-text-tertiary"><Icon name="clock" size={44} strokeWidth={1.6} /></div>
          <p className="text-text-tertiary text-sm mb-5">Kein aktives Spiel.</p>
          <button onClick={startGame} disabled={!data.participants.length}
            className="inline-flex items-center justify-center gap-1.5 w-full py-4 bg-system-green hover:opacity-90 active:scale-95 text-white font-bold text-lg rounded-2xl shadow-lg border-b-4 border-system-green disabled:opacity-40 transition-all mb-3">
            <Icon name="play" size={16} strokeWidth={2.2} /> Spiel starten
          </button>
          {data.games.length > 0 && (
            <p className="text-xs text-text-tertiary">Vorherige Spiele: {data.games.length} · Letztes Spiel: {(data.games[data.games.length-1].summary||[]).reduce((s,r)=>s+r.totalShots,0)} Shots</p>
          )}
        </div>
      ) : (
        <>
          {/* Live header */}
          <div className="panel-green rounded-2xl p-3 flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-system-green status-ping flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-system-green text-sm">Spiel läuft</span>
                <span className="text-[0.6875rem] font-mono bg-system-green/15 text-system-green px-1.5 py-0.5 rounded-lg font-bold tabular-nums">
                  {fmtElapsed(elapsed)}
                </span>
              </div>
              <div className="text-[0.625rem] text-system-green mt-0.5">
                Start: {new Date(data.currentGame.startedAt).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})} · {data.currentGame.events.length} Ereignisse
              </div>
            </div>
            <span className="text-xs panel-green text-system-green px-2 py-1 rounded-full font-bold">
              {totalShotsAll()} <Icon name="glass" size={15} strokeWidth={2.2} />
            </span>
            <button onClick={() => setShowOverview(v => !v)}
              className={`text-xs px-2 py-1 rounded-lg border font-medium transition-all ${showOverview ? 'bg-system-blue/15 text-system-blue border-system-blue/45' : 'bg-bg-tertiary text-text-tertiary border-border-light'}`}>
              <Icon name="clipboard" size={16} strokeWidth={2.2} />
            </button>
          </div>

          {/* Shot rule banner */}
          <div className="panel-orange rounded-xl px-3 py-2 text-xs text-system-orange text-center font-medium">
            <Icon name="glass" size={14} strokeWidth={2.2} /> Jede <strong>{data.settings.mentionsPerShot}. Nennung</strong> pro Teilnehmer (alle Spieler zusammen) = 1 Shot
          </div>

          {/* Overview matrix */}
          {showOverview && (
            <div className="bg-bg-elevated border border-border-light rounded-2xl p-4">
              <h4 className="karten-titel mb-3 inline-flex items-center gap-1.5"><Icon name="eye" size={15} strokeWidth={2.2} /> Wer hat wen?</h4>
              <div className="space-y-2.5">
                {data.participants.map(p => {
                  const c = pc(p);
                  const assigned = data.assignments[p.id] || [];
                  const total = mentionsFor(p.id);
                  const shots = shotsFor(p.id);
                  const next  = nextShotIn(p.id);
                  return (
                    <div key={p.id} className="flex items-start gap-2">
                      <div className="flex flex-col items-center gap-0.5 min-w-[4.25rem]">
                        <div className="flex items-center gap-1">
                          <div className={`w-2 h-2 rounded-full ${c.dot}`} />
                          <span className={`text-xs font-bold ${c.text} truncate`}>{p.name}</span>
                        </div>
                        <span className="text-[0.625rem] text-text-tertiary">{total}× · {shots} <Icon name="glass" size={10} strokeWidth={2.2} /></span>
                      </div>
                      <div className="flex flex-wrap gap-1 flex-1">
                        {assigned.map(a => {
                          const tColor = tc(a.teamColor || 'blue');
                          const m = data.currentGame.mentions[a.playerId] || 0;
                          return (
                            <span key={a.playerId} className={`text-[0.6875rem] px-1.5 py-0.5 rounded-full border font-medium ${tColor.badge}`}>
                              {a.playerName}{m > 0 ? ` (${m})` : ''}
                            </span>
                          );
                        })}
                        {!assigned.length && <span className="text-xs text-text-tertiary italic">—</span>}
                      </div>
                      {total > 0 && (
                        <div className={`text-[0.625rem] text-center min-w-[2rem] ${next === 1 ? 'text-system-red font-black' : 'text-text-tertiary'}`}>
                          {next === data.settings.mentionsPerShot ? '' : `${next}×`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Participant cards */}
          <div className="space-y-4">
            {data.participants.map(p => {
              const c        = pc(p);
              const assigned = data.assignments[p.id] || [];
              const total    = mentionsFor(p.id);
              const shots    = shotsFor(p.id);
              const next     = nextShotIn(p.id);
              const isFlash  = shotFlash.has(p.id);
              const nearShot = next === 1 && total > 0;

              return (
                <div key={p.id}
                  className={`rounded-2xl overflow-hidden transition-all duration-300 ${c.panel} ${isFlash ? `ring-4 ${c.ring} scale-[1.01]` : ''}`}>

                  {/* Flash */}
                  {isFlash && (
                    <div className="bg-system-red text-white text-center py-2.5 font-black text-lg animate-bounce">
                      <span className="inline-flex items-center justify-center gap-2">
                        <Icon name="glass" size={18} strokeWidth={2.4} />
                        {p.name.toUpperCase()} TRINKEN!
                        <Icon name="glass" size={18} strokeWidth={2.4} />
                      </span>
                    </div>
                  )}

                  {/* Participant header – shows TOTAL stats */}
                  <div className={`${c.panel} border-0 rounded-none px-4 py-2.5 flex items-center gap-3`}>
                    <div className={`w-2.5 h-2.5 rounded-full ${c.dot} flex-shrink-0`} />
                    <span className={`font-bold text-sm ${c.text} flex-1`}>{p.name}</span>
                    {/* Total mentions */}
                    <div className="flex items-center gap-3">
                      <div className="text-center">
                        <div className="text-xl font-black text-text-secondary leading-none">{total}</div>
                        <div className="text-[0.625rem] text-text-tertiary leading-none mt-0.5">Nenn.</div>
                      </div>
                      <div className="text-center">
                        <div className="text-xl font-black text-system-orange leading-none">{shots}</div>
                        <div className="text-text-tertiary leading-none mt-0.5"><Icon name="glass" size={11} strokeWidth={2.2} /></div>
                      </div>
                      {/* Next shot indicator */}
                      <div className={`text-center w-10 ${nearShot ? 'opacity-100' : 'opacity-40'}`}>
                        <div className={`text-xl font-black leading-none ${nearShot ? 'text-system-red animate-pulse' : 'text-text-tertiary'}`}>{next}</div>
                        <div className="text-[0.625rem] text-text-tertiary leading-none mt-0.5 inline-flex items-center gap-0.5">bis <Icon name="glass" size={11} strokeWidth={2.2} /></div>
                      </div>
                    </div>
                  </div>

                  {/* Per-player rows */}
                  <div className="bg-bg-elevated divide-y divide-gray-50">
                    {!assigned.length && (
                      <div className="px-4 py-3 text-xs text-text-tertiary italic text-center">
                        Kein Spieler → gehe zur Auslosung
                      </div>
                    )}
                    {assigned.map(a => {
                      const tColor  = tc(a.teamColor || 'blue');
                      const ments   = data.currentGame.mentions[a.playerId] || 0;

                      return (
                        <div key={a.playerId} className="flex items-center gap-3 px-4 py-3">
                          {/* Player info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <div className={`w-2 h-2 rounded-full ${tColor.dot} flex-shrink-0`} />
                              <span className="font-semibold text-sm text-text-primary truncate">
                                {a.playerNumber ? `#${a.playerNumber} ` : ''}{a.playerName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 pl-3.5">
                              <span className={`text-[0.625rem] px-1.5 py-0.5 rounded-full border ${tColor.badge} font-medium`}>{a.teamName}</span>
                              {ments > 0 && <span className="text-xs text-text-tertiary">{ments}× genannt</span>}
                            </div>
                          </div>
                          {/* Mention count */}
                          <div className="text-2xl font-black text-text-tertiary w-7 text-center select-none">{ments || ''}</div>
                          {/* + Button */}
                          <button
                            onClick={() => addMention(p.id, a.playerId, a.playerName, a.teamName)}
                            className={`w-14 h-14 rounded-2xl text-white font-black text-3xl shadow-lg active:scale-90 transition-all border-b-4 ${c.btn}`}
                            style={{ borderBottomColor:'rgba(0,0,0,0.22)' }}>
                            +
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="grid grid-cols-3 gap-2">
            <button onClick={undoMention} disabled={!data.currentGame.events.length}
              className="py-3 rounded-xl bg-bg-tertiary hover:bg-bg-tertiary disabled:opacity-40 text-text-secondary font-medium text-sm border border-border-medium active:scale-95 transition-all">
              ↩ Undo
            </button>
            <button onClick={newGame}
              className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-system-blue/10 hover:bg-system-blue/15 active:scale-95 text-system-blue font-semibold text-sm border border-system-blue/25 transition-all">
              <Icon name="undo" size={14} strokeWidth={2.2} /> Neu
            </button>
            <button onClick={() => { if(window.confirm('Spiel beenden?')) endGame(); }}
              className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-system-red hover:bg-system-red active:scale-95 text-white font-bold text-sm border-b-4 border-system-red transition-all">
              <Icon name="check" size={14} strokeWidth={2.2} /> Ende
            </button>
          </div>

          {/* Events log */}
          {data.currentGame.events.length > 0 && (
            <div className="bg-bg-elevated border border-border-light rounded-2xl p-4">
              <h4 className="inline-flex items-center justify-center gap-1.5 karten-titel mb-2">
                <Icon name="clipboard" size={14} strokeWidth={2.2} /> Verlauf · {data.currentGame.events.length} Ereignisse
              </h4>
              <div className="space-y-1 max-h-44 overflow-y-auto">
                {[...data.currentGame.events].reverse().slice(0, 30).map((ev, i) => {
                  const part = data.participants.find(p => p.id === ev.participantId);
                  const c    = part ? pc(part) : P_COLORS[0];
                  const tColor = tc(data.assignments[ev.participantId]?.find?.(a => a.playerId === ev.playerId)?.teamColor || 'blue');
                  return (
                    <div key={ev.id||i} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs ${ev.shotTriggered ? 'panel-orange' : 'panel-gray'}`}>
                      {ev.shotTriggered ? <Icon name="glass" size={14} strokeWidth={2.2} className="text-system-orange" /> : <span className="w-3.5" />}
                      <div className={`w-1.5 h-1.5 rounded-full ${c.dot} flex-shrink-0`} />
                      <span className={`font-semibold ${c.text}`}>{ev.participantName}</span>
                      <span className="text-text-tertiary">→</span>
                      <span className={`font-medium px-1 py-0.5 rounded border text-[0.625rem] ${tColor.badge}`}>{ev.playerName}</span>
                      <span className="text-text-tertiary ml-auto text-[0.625rem]">Σ{ev.mentionCountTotal}</span>
                      {ev.shotTriggered && <span className="text-system-orange font-black">SHOT!</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
