export default function BlackjackRunde({ bjTracking, startNewRound, finishCurrentRound, endBjSession, resetBjTracking, letztes, undoLastGame }) {
  return (
    <div className="modern-card mb-6 panel-blue">
      <h4 className="karten-titel mb-4 text-system-indigo flex items-center gap-2">
        Runden-Verwaltung
      </h4>
      
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {!bjTracking.currentRound.active ? (
          <div className="text-center">
            <button
              onClick={startNewRound}
              className="btn-brand px-6 py-4 rounded-xl font-bold min-h-[56px]"
            >
              Neue Runde starten
            </button>
            <p className="text-caption2 text-text-tertiary mt-2">
              Ein Gewinn-Knopf startet die Runde ebenfalls.
            </p>
          </div>
        ) : (
          <button
            onClick={finishCurrentRound}
            className="btn-brand px-6 py-4 rounded-xl font-bold min-h-[56px]"
          >
            Runde abschließen
          </button>
        )}
        
        <button
          onClick={endBjSession}
          className="btn-soft btn-soft-purple px-6 py-4 rounded-xl font-bold min-h-[56px]"
        >
          Abend abrechnen
        </button>
        
        <button
          onClick={() => { if (window.confirm('Gesamtes Blackjack-Tracking (Einsätze, Ergebnisse, Verlauf) zurücksetzen?')) resetBjTracking(); }}
          className="btn-soft btn-soft-gray px-6 py-4 rounded-xl font-bold min-h-[56px]"
        >
          Alles zurücksetzen
        </button>
      </div>

      {letztes && (
        <button type="button" onClick={undoLastGame}
                className="btn-compact mt-3 w-full h-11 px-3 rounded-xl bg-bg-elevated text-footnote font-medium text-text-secondary truncate">
          Zurücknehmen: {letztes.description}
        </button>
      )}

      {bjTracking.currentRound.active && (
        <div className="mt-4 p-4 bg-bg-elevated rounded-lg border border-system-indigo/25">
          <div className="text-center">
            <div className="text-sm font-medium text-system-indigo mb-2">
              Aktuelle Runde {bjTracking.currentRound.roundNumber}
            </div>
            <div className="text-xs text-system-indigo mb-3">
              {bjTracking.currentRound.games.length} Spiele in dieser Runde
            </div>
            {/* Progress indicator in round info */}
            {bjTracking.currentRound.games.length >= 10 && (
              <div className="panel-green rounded-lg p-2">
                <span className="text-system-green text-xs font-medium">
                  10 Spiele erreicht — mit „Runde abschließen“ geht es weiter.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
