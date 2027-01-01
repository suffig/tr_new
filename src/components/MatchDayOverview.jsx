import { useState, useMemo } from 'react';
import { getTeamDisplay } from '../constants/teams';
import Icon from './icons/Icon';

export default function MatchDayOverview({ matches }) {
  const [selectedDate, setSelectedDate] = useState(null);

  // Group matches by date
  const matchesByDate = useMemo(() => {
    if (!matches) return {};
    
    return matches.reduce((grouped, match) => {
      const date = match.date;
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(match);
      return grouped;
    }, {});
  }, [matches]);

  // Get unique dates sorted by newest first
  const matchDates = useMemo(() => {
    return Object.keys(matchesByDate)
      .sort((a, b) => new Date(b) - new Date(a));
  }, [matchesByDate]);

  // Calculate interesting stats for a specific date
  const calculateMatchDayStats = (dateMatches) => {
    if (!dateMatches || dateMatches.length === 0) return null;

    const totalGoals = dateMatches.reduce((sum, match) => 
      sum + (match.goalsa || 0) + (match.goalsb || 0), 0);
    
    const totalMatches = dateMatches.length;
    const avgGoalsPerMatch = (totalMatches > 0 ? totalGoals / totalMatches : 0)
      .toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    
    // Find highest scoring match
    const highestScoringMatch = dateMatches.reduce((highest, match) => {
      const matchGoals = (match.goalsa || 0) + (match.goalsb || 0);
      const highestGoals = (highest.goalsa || 0) + (highest.goalsb || 0);
      return matchGoals > highestGoals ? match : highest;
    }, dateMatches[0]);

    // Calculate team performance for this day
    let aekWins = 0, realWins = 0, aekGoals = 0, realGoals = 0;
    
    dateMatches.forEach(match => {
      const aekMatchGoals = match.goalsa || 0;
      const realMatchGoals = match.goalsb || 0;
      
      aekGoals += aekMatchGoals;
      realGoals += realMatchGoals;
      
      if (aekMatchGoals > realMatchGoals) aekWins++;
      else if (realMatchGoals > aekMatchGoals) realWins++;
    });

    // Find most productive player of the day
    const playerGoals = {};
    dateMatches.forEach(match => {
      // Process AEK goals with error handling
      if (match.goalslista) {
        try {
          const aekGoalsList = typeof match.goalslista === 'string' 
            ? JSON.parse(match.goalslista) 
            : match.goalslista;
          
          if (Array.isArray(aekGoalsList)) {
            aekGoalsList.forEach(goal => {
              const playerName = typeof goal === 'string' ? goal : goal.player;
              const goalCount = typeof goal === 'string' ? 1 : (goal.count || 1);
              playerGoals[playerName] = (playerGoals[playerName] || 0) + goalCount;
            });
          }
        } catch (error) {
          console.warn('Error parsing AEK goals list for match:', match.id, error);
        }
      }

      // Process Real goals with error handling
      if (match.goalslistb) {
        try {
          const realGoalsList = typeof match.goalslistb === 'string' 
            ? JSON.parse(match.goalslistb) 
            : match.goalslistb;
          
          if (Array.isArray(realGoalsList)) {
            realGoalsList.forEach(goal => {
              const playerName = typeof goal === 'string' ? goal : goal.player;
              const goalCount = typeof goal === 'string' ? 1 : (goal.count || 1);
              playerGoals[playerName] = (playerGoals[playerName] || 0) + goalCount;
            });
          }
        } catch (error) {
          console.warn('Error parsing Real goals list for match:', match.id, error);
        }
      }
    });

    // Ein Eigentor ist keine Torschuetzenleistung.
    for (const n of Object.keys(playerGoals)) if (n.startsWith('Eigentore_')) delete playerGoals[n];

    const topScorer = Object.entries(playerGoals).reduce((top, [player, goals]) => 
      goals > (top.goals || 0) ? { player, goals } : top, { player: null, goals: 0 });

    // Calculate margin statistics
    const margins = dateMatches.map(match => 
      Math.abs((match.goalsa || 0) - (match.goalsb || 0))
    );
    const avgMargin = margins.length > 0 
      ? (margins.reduce((sum, margin) => sum + margin, 0) / margins.length).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : '0.0';

    const closeGames = margins.filter(margin => margin <= 1).length;
    const blowouts = margins.filter(margin => margin >= 3).length;

    // Check for special events (hat-tricks, clean sheets, etc.)
    const specialEvents = [];
    
    // Ueber den ganzen Spieltag, deshalb einmal und nicht je Spiel.
    Object.entries(playerGoals).forEach(([player, goals]) => {
      if (goals >= 3) {
        specialEvents.push({ type: 'hat-trick', description: `${player} erzielte ${goals} Tore` });
      }
    });

    dateMatches.forEach(match => {
      // Check for clean sheets
      if ((match.goalsa || 0) === 0) {
        specialEvents.push({
          type: 'clean-sheet',
          team: 'Real',
          description: `${getTeamDisplay('Real')} hielt die Null`
        });
      }
      if ((match.goalsb || 0) === 0) {
        specialEvents.push({
          type: 'clean-sheet',
          team: 'AEK',
          description: `${getTeamDisplay('AEK')} hielt die Null`
        });
      }

      // Check for high-scoring games
      const totalMatchGoals = (match.goalsa || 0) + (match.goalsb || 0);
      if (totalMatchGoals >= 6) {
        specialEvents.push({
          type: 'high-scoring',
          goals: totalMatchGoals,
          description: `Torspektakel mit ${totalMatchGoals} Toren`
        });
      }
    });

    return {
      totalMatches,
      totalGoals,
      avgGoalsPerMatch,
      aekWins,
      realWins,
      aekGoals,
      realGoals,
      topScorer,
      highestScoringMatch,
      avgMargin,
      closeGames,
      blowouts,
      specialEvents,
      playerGoals
    };
  };

  const selectedDateStats = selectedDate ? calculateMatchDayStats(matchesByDate[selectedDate]) : null;

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('de-DE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatShortDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="modern-card">
        {/* Kopf wie ueberall sonst in der App: SVG-Icon statt Emoji, und ohne
            den Untertitel "Detaillierte Analyse pro Spieltag mit interessanten
            Statistiken" — der beschrieb, was die Ueberschrift schon sagt. */}
        <div className="flex items-center gap-3 mb-4">
          <span className="w-9 h-9 rounded-xl bg-system-purple/12 text-system-purple flex items-center justify-center flex-shrink-0">
            <Icon name="calendar" size={18} strokeWidth={2.1} />
          </span>
          <h3 className="karten-titel">Spieltag-Übersicht</h3>
        </div>

        {/* Date Selector */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Spieltag auswählen ({matchDates.length} verfügbar)
          </label>
          <select
            value={selectedDate || ''}
            onChange={(e) => setSelectedDate(e.target.value || null)}
            className="form-input w-full max-w-md"
          >
            <option value="">-- Spieltag wählen --</option>
            {matchDates.map(date => (
              <option key={date} value={date}>
                {formatDate(date)} ({matchesByDate[date].length} Spiel{matchesByDate[date].length !== 1 ? 'e' : ''})
              </option>
            ))}
          </select>
        </div>

        {/* Quick Overview of All Match Days */}
        {!selectedDate && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matchDates.slice(0, 6).map(date => {
              const dayStats = calculateMatchDayStats(matchesByDate[date]);
              return (
                <div
                  key={date}
                  onClick={() => setSelectedDate(date)}
                  className="p-4 bg-bg-secondary rounded-lg border border-border-light hover:border-system-blue cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <div className="text-sm font-medium text-text-primary mb-2">
                    {formatShortDate(date)}
                  </div>
                  <div className="text-xs text-text-secondary mb-2">
                    {dayStats.totalMatches} Spiel{dayStats.totalMatches !== 1 ? 'e' : ''}
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Tore:</span>
                      <span className="font-medium text-text-primary">{dayStats.totalGoals}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">⌀ pro Spiel:</span>
                      <span className="font-medium text-text-primary">{dayStats.avgGoalsPerMatch}</span>
                    </div>
                    {dayStats.topScorer.player && (
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Top:</span>
                        <span className="font-medium text-fifa-green">
                          {dayStats.topScorer.player.split(' ').slice(-1)[0]} ({dayStats.topScorer.goals})
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Selected Date Statistics */}
      {selectedDate && selectedDateStats && (
        <div className="space-y-6">
          {/* Selected Date Header */}
          <div className="modern-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="karten-titel">
                  {formatDate(selectedDate)}
                </h3>
                <p className="text-text-secondary">
                  {selectedDateStats.totalMatches} Spiel{selectedDateStats.totalMatches !== 1 ? 'e' : ''} an diesem Tag
                </p>
              </div>
              <button
                onClick={() => setSelectedDate(null)}
                aria-label="Auswahl aufheben"
                className="text-text-muted hover:text-text-primary"
              >
                <Icon name="x" size={16} strokeWidth={2.4} />
              </button>
            </div>

            {/* Special Events */}
            {selectedDateStats.specialEvents.length > 0 && (
              <div className="mb-4">
                <h4 className="karten-titel mb-2 inline-flex items-center gap-2"><Icon name="sparkles" size={16} strokeWidth={2.2} className="text-system-yellow" />Besondere Ereignisse</h4>
                <div className="space-y-2">
                  {selectedDateStats.specialEvents.map((event, index) => (
                    <div
                      key={index}
                      className={`p-2 rounded-lg text-sm ${
                        event.type === 'hat-trick' ? 'bg-system-yellow/10 text-system-yellow border border-system-yellow/25' :
                        event.type === 'clean-sheet' ? 'bg-system-green/10 text-system-green border border-system-green/25' :
                        event.type === 'high-scoring' ? 'bg-system-red/10 text-system-red border border-system-red/25' :
                        'bg-system-blue/10 text-system-blue border border-system-blue/25'
                      }`}
                    >
                      {event.description}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="modern-card text-center">
              <div className="text-2xl font-bold text-text-primary">{selectedDateStats.totalGoals}</div>
              <div className="text-sm text-text-secondary">Tore insgesamt</div>
              <div className="text-xs text-text-muted">⌀ {selectedDateStats.avgGoalsPerMatch} pro Spiel</div>
            </div>
            
            <div className="modern-card text-center">
              <div className="text-2xl font-bold text-system-blue">{selectedDateStats.aekWins}</div>
              <div className="text-sm text-text-secondary">{getTeamDisplay('AEK')} Siege</div>
              <div className="text-xs text-text-muted">{selectedDateStats.aekGoals} Tore erzielt</div>
            </div>
            
            <div className="modern-card text-center">
              <div className="text-2xl font-bold text-system-red">{selectedDateStats.realWins}</div>
              <div className="text-sm text-text-secondary">{getTeamDisplay('Real')} Siege</div>
              <div className="text-xs text-text-muted">{selectedDateStats.realGoals} Tore erzielt</div>
            </div>
            
            <div className="modern-card text-center">
              <div className="text-2xl font-bold text-fifa-green">
                {selectedDateStats.topScorer.player ? selectedDateStats.topScorer.goals : '0'}
              </div>
              <div className="text-sm text-text-secondary">Meiste Tore</div>
              <div className="text-xs text-text-muted">
                {selectedDateStats.topScorer.player ? 
                  selectedDateStats.topScorer.player.split(' ').slice(-1)[0] : 
                  'Kein Torschütze'
                }
              </div>
            </div>
          </div>

          {/* Match Details */}
          <div className="modern-card">
            <h4 className="karten-titel mb-4 inline-flex items-center gap-2"><Icon name="football" size={16} strokeWidth={2.2} className="text-system-green" />Spiele im Detail</h4>
            <div className="space-y-4">
              {matchesByDate[selectedDate].map((match) => (
                <div key={match.id} className="p-4 bg-bg-secondary rounded-lg border border-border-light">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 bg-system-blue text-white rounded text-xs flex items-center justify-center font-bold">A</span>
                        <span className="font-medium text-text-primary">{getTeamDisplay('AEK')}</span>
                      </div>
                      <div className="text-xl font-bold">
                        {match.goalsa || 0} : {match.goalsb || 0}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-text-primary">{getTeamDisplay('Real')}</span>
                        <span className="w-6 h-6 bg-system-red text-white rounded text-xs flex items-center justify-center font-bold">R</span>
                      </div>
                    </div>
                    <div className="text-sm text-text-muted">
                      {(() => {
                        const totalMatchGoals = (match.goalsa || 0) + (match.goalsb || 0);
                        const margin = Math.abs((match.goalsa || 0) - (match.goalsb || 0));
                        
                        if (totalMatchGoals === 0) return 'Torlos';
                        if (totalMatchGoals >= 6) return 'Torspektakel';
                        if (margin === 0) return 'Unentschieden';
                        if (margin >= 3) return 'Deutlicher Sieg';
                        if (margin === 1) return 'Knapper Sieg';
                        return 'Normales Spiel';
                      })()}
                    </div>
                  </div>

                  {/* Goal Scorers */}
                  {(match.goalslista || match.goalslistb) && (
                    <div className="space-y-2">
                      {match.goalslista && (() => {
                        try {
                          const aekGoals = typeof match.goalslista === 'string' 
                            ? JSON.parse(match.goalslista) 
                            : match.goalslista;
                          return Array.isArray(aekGoals) && aekGoals.length > 0;
                        } catch {
                          return false;
                        }
                      })() && (
                        <div className="text-sm">
                          <span className="text-system-blue font-medium">{getTeamDisplay('AEK')}: </span>
                          {(() => {
                            try {
                              const aekGoals = typeof match.goalslista === 'string' 
                                ? JSON.parse(match.goalslista) 
                                : match.goalslista;
                              return Array.isArray(aekGoals) ? aekGoals.map((goal, goalIndex) => {
                                const player = typeof goal === 'string' ? goal : goal.player;
                                const count = typeof goal === 'string' ? 1 : (goal.count || 1);
                                return (
                                  <span key={goalIndex} className="mr-2">
                                    {player} {count > 1 ? `(${count})` : ''}
                                  </span>
                                );
                              }) : [];
                            } catch (error) {
                              console.warn('Error parsing AEK goals for display:', error);
                              return <span className="text-system-red text-xs">Fehler beim Laden der Torschützen</span>;
                            }
                          })()}
                        </div>
                      )}
                      
                      {match.goalslistb && (() => {
                        try {
                          const realGoals = typeof match.goalslistb === 'string' 
                            ? JSON.parse(match.goalslistb) 
                            : match.goalslistb;
                          return Array.isArray(realGoals) && realGoals.length > 0;
                        } catch {
                          return false;
                        }
                      })() && (
                        <div className="text-sm">
                          <span className="text-system-red font-medium">{getTeamDisplay('Real')}: </span>
                          {(() => {
                            try {
                              const realGoals = typeof match.goalslistb === 'string' 
                                ? JSON.parse(match.goalslistb) 
                                : match.goalslistb;
                              return Array.isArray(realGoals) ? realGoals.map((goal, goalIndex) => {
                                const player = typeof goal === 'string' ? goal : goal.player;
                                const count = typeof goal === 'string' ? 1 : (goal.count || 1);
                                return (
                                  <span key={goalIndex} className="mr-2">
                                    {player} {count > 1 ? `(${count})` : ''}
                                  </span>
                                );
                              }) : [];
                            } catch (error) {
                              console.warn('Error parsing Real goals for display:', error);
                              return <span className="text-system-red text-xs">Fehler beim Laden der Torschützen</span>;
                            }
                          })()}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Man of the Match */}
                  {match.manofthematch && (
                    <div className="mt-2 text-sm">
                      <span className="text-system-yellow font-medium inline-flex items-center gap-1"><Icon name="starFilled" size={13} strokeWidth={0} />Spieler des Spiels: </span>
                      <span className="text-text-secondary">{match.manofthematch}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Game Analysis */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="modern-card">
              <h4 className="karten-titel mb-4 inline-flex items-center gap-2"><Icon name="chart" size={16} strokeWidth={2.2} className="text-system-blue" />Spielanalyse</h4>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-text-secondary">Durchschnittliche Tordifferenz:</span>
                  <span className="font-medium text-text-primary">{selectedDateStats.avgMargin}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Enge Spiele (≤1 Tor):</span>
                  <span className="font-medium text-text-primary">{selectedDateStats.closeGames}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Deutliche Siege (≥3 Tore):</span>
                  <span className="font-medium text-text-primary">{selectedDateStats.blowouts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Höchste Toranzahl:</span>
                  <span className="font-medium text-text-primary">
                    {(selectedDateStats.highestScoringMatch.goalsa || 0) + (selectedDateStats.highestScoringMatch.goalsb || 0)} Tore
                  </span>
                </div>
              </div>
            </div>

            <div className="modern-card">
              <h4 className="karten-titel mb-4 inline-flex items-center gap-2"><Icon name="user" size={16} strokeWidth={2.2} className="text-system-purple" />Top-Torschützen des Tages</h4>
              <div className="space-y-2">
                {Object.entries(selectedDateStats.playerGoals)
                  .sort(([,a], [,b]) => b - a)
                  .slice(0, 5)
                  .map(([player, goals], index) => (
                    <div key={player} className="flex items-center justify-between py-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          index === 0 ? 'bg-system-yellow text-white' :
                          index === 1 ? 'bg-border-strong text-white' :
                          index === 2 ? 'bg-system-orange text-white' :
                          'bg-bg-tertiary text-text-secondary'
                        }`}>
                          {index + 1}
                        </span>
                        <span className="font-medium text-text-primary">{player}</span>
                      </div>
                      <span className="font-bold text-fifa-green">{goals} Tor{goals !== 1 ? 'e' : ''}</span>
                    </div>
                  ))
                }
                {Object.keys(selectedDateStats.playerGoals).length === 0 && (
                  <div className="text-center text-text-muted py-4">
                    Keine Torschützen an diesem Tag
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}