import { getTeamDisplay } from '../../../constants/teams';
import Icon from '../../icons/Icon';
import { dez } from './formate';

/**
 * Zwei Ranglisten, die frueher in der Teams-Ansicht standen.
 *
 * "Wenn sie treffen, dann richtig" und "Preis-Leistung" sind Spielerwerte —
 * in einem Team-Vergleich hatten sie nichts zu suchen. Sie stehen jetzt bei
 * den Spielern, wohin sie gehoeren.
 *
 * Mit ihnen geflogen sind zwei Karten aus derselben Ansicht:
 * "Spielintensitaet & Tordifferenzen" (dieselbe Verteilung, die die
 * Teams-Ansicht jetzt vollstaendig zeigt) und "Aktuelle Form (letzte 10)",
 * die auf der Startseite, im Duell als Formkurve und im Saisonverlauf ueber
 * der Spieleliste schon dreimal steht. Ausserdem war goalTimingAnalysis tot:
 * die drei Zaehler wurden angelegt, nie hochgezaehlt und nie angezeigt —
 * Halbzeit-Tore erfasst diese App gar nicht.
 */
export default function Ranglisten({ playerStats }) {
  const jeTrefferSpiel = playerStats
    .filter((p) => (p.trefferSpiele || 0) > 0)
    .map((player) => ({
      name: player.name,
      team: player.team,
      goals: player.goals || 0,
      trefferSpiele: player.trefferSpiele || 0,
      jeTrefferSpiel: player.toreJeTrefferSpiel || 0,
      value: player.value || 0,
      valuePerGoal: player.goals > 0 ? (player.value || 0) / player.goals : null,
    }))
    .sort((a, b) => b.jeTrefferSpiel - a.jeTrefferSpiel || b.goals - a.goals)
    .slice(0, 10);

  if (jeTrefferSpiel.length === 0) return null;
  const metrics = { playerEfficiency: jeTrefferSpiel };

  return (
    <div className="space-y-6">
<div className="modern-card p-6">
      <h3 className="karten-titel mb-1 flex items-center gap-2">
        <Icon name="zap" size={18} strokeWidth={2.2} />
        Wenn sie treffen, dann richtig
      </h3>
      <p className="text-caption2 text-text-tertiary mb-4">
        Tore geteilt durch die Spiele, in denen sie getroffen haben.
      </p>
      
      <div className="space-y-3">
        {metrics.playerEfficiency.slice(0, 8).map((player, index) => (
          <div key={player.name} className="flex items-center justify-between p-3 bg-bg-secondary rounded-lg">
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                index === 0 ? 'bg-system-orange text-white' :
                index === 1 ? 'bg-text-tertiary text-white' :
                index === 2 ? 'bg-system-orange text-white' :
                'bg-bg-tertiary text-text-primary'
              }`}>
                {index + 1}
              </div>
              <div>
                <div className="font-medium text-text-primary">{player.name}</div>
                <div className="text-xs text-text-muted">{getTeamDisplay(player.team)}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold text-text-primary num-tabular">{dez(player.jeTrefferSpiel)}</div>
              <div className="text-xs text-text-muted">
                Tore je Trefferspiel · {player.goals} in {player.trefferSpiele}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
<div className="modern-card p-6">
      <h3 className="karten-titel mb-4 flex items-center gap-2">
        <Icon name="euro" size={18} strokeWidth={2.2} />
        Preis-Leistungs-Verhältnis
      </h3>
      
      <div className="space-y-3">
        {metrics.playerEfficiency
          .filter(p => p.value > 0 && p.goals > 0)
          .filter(p => p.valuePerGoal != null)
          .sort((a, b) => a.valuePerGoal - b.valuePerGoal)
          .slice(0, 5)
          .map((player, index) => (
            <div key={player.name} className="flex items-center justify-between p-3 bg-bg-secondary rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 bg-system-green/10 rounded-full flex items-center justify-center">
                  <span className="text-xs font-bold text-system-green">{index + 1}</span>
                </div>
                <div>
                  <div className="font-medium text-text-primary">{player.name}</div>
                  <div className="text-xs text-text-muted">{getTeamDisplay(player.team)} • {player.goals} Tore</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-system-green num-tabular">{dez(player.valuePerGoal)} Mio €</div>
                <div className="text-xs text-text-muted">pro Tor</div>
              </div>
            </div>
          ))}
      </div>
    </div>
    </div>
  );
}
