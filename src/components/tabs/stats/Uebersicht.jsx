import { getTeamDisplay } from '../../../constants/teams';
import Icon from '../../icons/Icon';
import TeamLogo from '../../TeamLogo';
import { datumLang, dez } from './formate';
import { HighlightKarte, Kennzahl } from './Karten';

export default function Uebersicht({ playerStats, filteredMatches, totalMatches, advancedStats, headToHead }) {
  // Calculate enhanced statistics for the selected time period
  const topScorer = playerStats.length > 0 ? playerStats[0] : null;
  const topSdSPlayer = playerStats
    .filter(p => p.sdsCount > 0)
    .sort((a, b) => b.sdsCount - a.sdsCount)[0];
  
  // Calculate player with most goals in a single match
  const mostGoalsInMatch = filteredMatches?.reduce((max, match) => {
    const processGoalsList = (goalsList) => {
      if (!goalsList) return [];
      try {
        return typeof goalsList === 'string' ? JSON.parse(goalsList) : goalsList;
      } catch {
        return [];
      }
    };
    
    const aekGoals = processGoalsList(match.goalslista);
    const realGoals = processGoalsList(match.goalslistb);
    
    [...aekGoals, ...realGoals].forEach(goal => {
      const player = typeof goal === 'object' ? goal.player : goal;
      const count = typeof goal === 'object' ? goal.count : 1;
      if (count > max.count) {
        max = { player, count, match };
      }
    });
    
    return max;
  }, { player: null, count: 0, match: null });

  return (
    <div className="space-y-6 mobile-card-list">
      {/* Vier Kennzahlen in einem Raster — dieselbe Kachel wie in
          Bierboerse und Marktwerten. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Kennzahl gross wert={totalMatches} label="Spiele gespielt" />
        <Kennzahl
          gross
          wert={advancedStats.totalGoals}
          label="Tore insgesamt"
          zusatz={`⌀ ${dez(totalMatches > 0 ? advancedStats.totalGoals / totalMatches : 0)} je Spiel`}
        />
        <Kennzahl
          wert={topScorer ? topScorer.name.split(' ').slice(-1)[0] : '–'}
          label={`Topscorer · ${topScorer ? topScorer.goals : 0} Tore`}
          zusatz={topScorer && topScorer.trefferSpiele > 0
            ? `in ${topScorer.trefferSpiele} ${topScorer.trefferSpiele === 1 ? 'Spiel' : 'Spielen'} getroffen` : null}
        />
        <Kennzahl
          wert={topSdSPlayer ? topSdSPlayer.name.split(' ').slice(-1)[0] : '–'}
          label={`Spieler des Spiels · ${topSdSPlayer ? topSdSPlayer.sdsCount : 0}×`}
          zusatz={topSdSPlayer && topSdSPlayer.sdsPercentage != null
            ? `${dez(topSdSPlayer.sdsPercentage, 1)} % der Spiele` : null}
        />
      </div>

      {/* Drei Einzelleistungen — dieselbe Karte, dreimal befuellt. */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <HighlightKarte
          logo={<TeamLogo team="aek" size="xs" />}
          titel={getTeamDisplay('AEK')}
          akzent="text-system-blue"
          wert={headToHead.biggestAekWin.diff > 0 ? headToHead.biggestAekWin.score : '–'}
          was="Größter Sieg"
          zeilen={headToHead.biggestAekWin.diff > 0 ? [
            `gegen ${headToHead.biggestAekWin.opponent}`,
            datumLang(headToHead.biggestAekWin.date),
          ] : []}
        />
        <HighlightKarte
          logo={<TeamLogo team="real" size="xs" />}
          titel={getTeamDisplay('Real')}
          akzent="text-system-red"
          wert={headToHead.biggestRealWin.diff > 0 ? headToHead.biggestRealWin.score : '–'}
          was="Größter Sieg"
          zeilen={headToHead.biggestRealWin.diff > 0 ? [
            `gegen ${headToHead.biggestRealWin.opponent}`,
            datumLang(headToHead.biggestRealWin.date),
          ] : []}
        />
        <HighlightKarte
          logo={<Icon name="trophy" size={16} strokeWidth={2.2} className="text-system-purple" />}
          titel="Beste Einzelleistung"
          akzent="text-system-purple"
          wert={mostGoalsInMatch?.player ? mostGoalsInMatch.player.split(' ').slice(-1)[0] : '–'}
          was={`Meiste Tore in einem Spiel: ${mostGoalsInMatch?.count || 0}`}
          zeilen={[mostGoalsInMatch?.date
            ? datumLang(mostGoalsInMatch.date) : null]}
        />
      </div>

      {/* Enhanced Additional Statistics Section */}
      {/* Hier stand ein Block "Erweiterte Statistiken" mit ⌀ Sperrenlänge,
          aktiven Torschützen und Gesamt-Sperren. Die letzten beiden zeigt die
          Spieler-Ansicht ohnehin, die ⌀ Sperrenlänge steht jetzt dort
          daneben — sie gehört inhaltlich zu den Sperren. Die Überschrift kam
          zudem in der Teams-Ansicht ein zweites Mal vor. */}

      {/* "Längste Siegesserien" stand hier — jetzt nur noch in den
          Einblicken. Dort steht sie vollstaendiger: neben den Siegen auch
          die laengste Serie ohne Gegentor und die laengste ungeschlagene,
          und dazu, ob eine davon gerade noch laeuft. Zwei Orte fuer dieselbe
          Zahl in EINEM Bereich waren einer zu viel. */}

      {/* "Besondere Statistiken" stand hier — zwei Kacheln, beide unbrauchbar:

          "Effizientester Spieler ... 12,00 Tore/Spiel" nahm bestRatio =
          player.trefferSpiele, also die ANZAHL DER SPIELE MIT TOR, und
          beschriftete sie als Tore je Spiel. Wer in zwoelf Spielen getroffen
          hat, stand dort mit "12,00 Tore/Spiel". Die Variable wurde beim
          Umbau auf Trefferspiele umgestellt, das Etikett nicht. Und selbst
          richtig beschriftet waere es "in den meisten Spielen getroffen" —
          das steht bei jedem Spieler als "Trifft in".

          "Team-Balance 67 % · Ausgeglichenheit (2:1)" war min/max der Siege
          als Prozentzahl. Ein erfundener Index fuer etwas, das der Balken im
          Direktvergleich zwei Karten weiter oben unmittelbar zeigt. */}

    {/* Team-Bilanz, Torschuetzenliste und SdS-Liste standen hier ein
        zweites Mal: Siege/Niederlagen/Zu Null wiederholen den
        Team-Vergleich, die Form steht schon im Banner ganz oben, und die
        beiden Ranglisten sind der Inhalt der Ansicht "Spieler". Eine
        Uebersicht, die alles noch einmal zeigt, ist keine Uebersicht. */}
  </div>
);
}
