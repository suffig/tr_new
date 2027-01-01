import Icon from '../../../icons/Icon';
import { P_COLORS, pc, tc } from './daten';

export default function Endergebnis({ lastGame, data, setSection }) {
  return (
    <div className="space-y-5">
      {!lastGame ? (
        <div className="text-center py-12 text-text-tertiary">
          <div className="mb-3 flex justify-center text-system-yellow"><Icon name="trophy" size={44} strokeWidth={1.6} /></div>
          <p>Noch kein abgeschlossenes Spiel.</p>
        </div>
      ) : (
        <>
          {/* Header */}
          {/* Ruhige Flaeche: hier stand oranger Text auf oranger Flaeche,
              gemessener Kontrastabstand 0. */}
          <div className="modern-card p-4 text-center">
            <div className="mb-1 flex justify-center text-system-yellow"><Icon name="trophy" size={34} strokeWidth={1.8} /></div>
            <div className="font-black text-xl text-system-orange mb-1">Spielergebnis</div>
            <div className="text-sm text-system-orange">
              {new Date(lastGame.startedAt).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})}
              {' · '}
              {new Date(lastGame.startedAt).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}–{new Date(lastGame.endedAt).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}
            </div>
            <div className="text-xs text-system-orange mt-1">Jede {lastGame.settings.mentionsPerShot}. Nennung = 1 Shot</div>
            <div className="text-3xl font-black text-system-orange mt-2">
              {(lastGame.summary||[]).reduce((s,r)=>s+r.totalShots,0)} <Icon name="glass" size={13} strokeWidth={2.2} /> gesamt
            </div>
          </div>

          {/* Podium */}
          {(() => {
            const sorted = [...(lastGame.summary||[])].sort((a,b) => b.totalShots-a.totalShots || b.totalMentions-a.totalMentions);
            return (
              <div className="space-y-3">
                {sorted.map((row, i) => {
                  const part = data.participants.find(p => p.id === row.participantId);
                  const c    = part ? pc(part) : P_COLORS[i % P_COLORS.length];
                  // Rangzahl statt Medaillen-Emoji: Gold, Silber und Bronze reichen nur
                  // bis Platz drei, danach stand dort ohnehin die Zahl. Jetzt durchgehend
                  // die Zahl, die ersten drei in ihrer Farbe.
                  const platzKlasse = i === 0 ? 'text-system-yellow' : i === 1 ? 'text-text-secondary'
                    : i === 2 ? 'text-system-orange' : 'text-text-tertiary';
                  return (
                    <div key={row.participantId} className={`rounded-2xl overflow-hidden ${c.panel}`}>
                      <div className={`${c.panel} border-0 rounded-none px-4 py-2.5 flex items-center gap-3`}>
                        <span className={`text-lg font-bold num-tabular ${platzKlasse}`}>{i + 1}.</span>
                        <span className={`font-bold ${c.text} flex-1`}>{row.participantName}</span>
                        <div className="flex gap-3 items-center">
                          <span className="text-sm text-text-tertiary">{row.totalMentions}×</span>
                          <span className="text-2xl font-black text-system-orange inline-flex items-center gap-1">{row.totalShots}<Icon name="glass" size={18} strokeWidth={2.2} /></span>
                        </div>
                      </div>
                      <div className="bg-bg-elevated px-4 py-2.5 flex flex-wrap gap-1.5">
                        {(row.players||[]).map(pl => {
                          const tColor = tc(pl.teamColor || 'blue');
                          return (
                            <span key={pl.playerId} className={`text-xs px-2 py-1 rounded-full border ${tColor.badge} font-medium`}>
                              {pl.playerNumber ? `#${pl.playerNumber} ` : ''}{pl.playerName}
                              <span className="opacity-60 ml-1">({pl.mentions}×)</span>
                            </span>
                          );
                        })}
                        {!(row.players||[]).length && <span className="text-xs text-text-tertiary italic">—</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Top players mentioned */}
          {(() => {
            const pm = {};
            for (const ev of (lastGame.events||[])) {
              if (!pm[ev.playerName]) pm[ev.playerName] = { count:0, team:ev.teamName };
              pm[ev.playerName].count++;
            }
            const top = Object.entries(pm).sort((a,b)=>b[1].count-a[1].count).slice(0,5);
            if (!top.length) return null;
            return (
              <div className="bg-bg-elevated border border-border-light rounded-2xl p-4">
                <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="football" size={16} strokeWidth={2.2} />Meistgenannte Spieler</h4>
                {top.map(([name, info], i) => (
                  <div key={name} className="flex items-center gap-3 mb-1.5">
                    <span className={`w-6 text-center num-tabular font-semibold ${
                      i===0 ? 'text-system-yellow' : i===1 ? 'text-text-secondary'
                      : i===2 ? 'text-system-orange' : 'text-text-tertiary'}`}>{i+1}.</span>
                    <span className="flex-1 text-sm font-medium text-text-primary">{name}</span>
                    <span className="text-xs text-text-tertiary">{info.team}</span>
                    <span className="text-sm font-black text-system-blue w-8 text-right">{info.count}×</span>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* New game from results */}
          <button onClick={() => { setSection('counter'); }}
            className="inline-flex items-center justify-center gap-1.5 w-full py-3.5 bg-system-green hover:opacity-90 active:scale-95 text-white font-bold rounded-2xl shadow-lg border-b-4 border-system-green transition-all">
            <Icon name="play" size={16} strokeWidth={2.2} /> Neues Spiel starten
          </button>

          {/* History */}
          {data.games.length > 1 && (
            <div className="bg-bg-elevated border border-border-light rounded-2xl p-4">
              <h4 className="karten-titel mb-3 inline-flex items-center gap-1.5"><Icon name="clipboard" size={15} strokeWidth={2.2} /> Alle Spiele ({data.games.length})</h4>
              <div className="space-y-2">
                {[...data.games].reverse().map((g, i) => {
                  const totalShots = (g.summary||[]).reduce((s,r)=>s+r.totalShots,0);
                  const winner = [...(g.summary||[])].sort((a,b)=>b.totalShots-a.totalShots)[0];
                  return (
                    <div key={g.id||i} className="flex items-center gap-3 px-3 py-2 bg-bg-tertiary rounded-xl border border-border-light text-sm">
                      <span className="text-text-tertiary font-mono text-xs w-5">#{data.games.length-i}</span>
                      <span className="text-text-secondary">{new Date(g.startedAt).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}</span>
                      {winner && <span className="text-xs text-text-tertiary flex-1 truncate"><Icon name="trophy" size={12} strokeWidth={2.2} className="text-system-yellow" /> {winner.participantName}</span>}
                      <span className="text-system-orange font-bold">{totalShots} <Icon name="glass" size={13} strokeWidth={2.2} /></span>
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
