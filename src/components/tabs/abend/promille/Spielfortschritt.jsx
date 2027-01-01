// Progress bar component for games (requirement 1)
export default function Spielfortschritt({ currentGames, maxGames = 10 }) {
  const progress = Math.min((currentGames / maxGames) * 100, 100);
  const isComplete = currentGames >= maxGames;
  
  return (
    <div className="w-full">
      <div className="flex justify-between text-sm font-medium mb-2">
        <span className="text-system-purple">Spiele-Fortschritt</span>
        <span className={`${isComplete ? 'text-system-green' : 'text-system-purple'}`}>
          {currentGames}/{maxGames} Spiele
        </span>
      </div>
      <div className="w-full bg-bg-tertiary rounded-full h-3 relative overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ${
            isComplete ? 'bg-system-green' : 'bg-system-purple'
          }`}
          style={{ width: `${progress}%` }}
        />
        {isComplete && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-white text-xs font-bold">Abgeschlossen</span>
          </div>
        )}
      </div>
      {isComplete && (
        <div className="text-center mt-2">
          <span className="text-xs text-system-green font-medium">
            10 Spiele erreicht — Zeit für eine neue Runde?
          </span>
        </div>
      )}
    </div>
  );
}
