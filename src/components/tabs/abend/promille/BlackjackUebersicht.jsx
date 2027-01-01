import { plusEuro } from './gemeinsam';

export default function BlackjackUebersicht({ bjTracking, managers }) {
  return (
    <div className="modern-card mb-6">
      <h4 className="karten-titel mb-4 flex items-center gap-2">
        Rundenübersicht
      </h4>
      
      <div className="space-y-4">
        {bjTracking.rounds.slice().reverse().map((round) => (
          <div key={round.id} className="panel-gray rounded-xl p-4">
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-2">
                <h5 className="font-bold text-text-secondary">
                  Runde {round.roundNumber}
                </h5>
                <span className="text-xs bg-bg-tertiary px-2 py-1 rounded-full text-text-secondary">
                  {round.gamesCount} Spiele
                </span>
              </div>
              <div className="text-xs text-text-tertiary">
                {new Date(round.endTime).toLocaleString('de-DE')}
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 mb-3">
              <div className="p-3 bg-system-blue/10 rounded-lg border border-system-blue/25">
                <div className="text-center">
                  <div className="font-bold text-system-blue">{managers.aek.name}</div>
                  <div className="text-xl font-bold text-system-blue">
                    {plusEuro(round.alexanderTotal)}
                  </div>
                </div>
              </div>
              <div className="p-3 bg-system-red/10 rounded-lg border border-system-red/25">
                <div className="text-center">
                  <div className="font-bold text-system-red">{managers.real.name}</div>
                  <div className="text-xl font-bold text-system-red">
                    {plusEuro(round.philipTotal)}
                  </div>
                </div>
              </div>
            </div>

            {/* Games in round */}
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-text-secondary hover:text-text-primary">
                Spiele anzeigen ({round.gamesCount})
              </summary>
              <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                {round.games.map((game) => (
                  <div key={game.id} className="text-xs p-2 bg-bg-elevated rounded border border-border-light flex justify-between items-center">
                    <span className="text-text-secondary">Spiel {game.gameNumber}</span>
                    <span className="font-medium text-text-primary">{game.description}</span>
                    <span className="text-text-tertiary">
                      {new Date(game.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
