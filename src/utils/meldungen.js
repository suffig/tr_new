// Wortlaut der Meldungen, fuer die Einblendung in der App und fuer Push.
import { getTeamDisplay } from '../constants/teams';

export const meldungTitel = (type, data) => {
  switch (type) {
    case 'match-created': return '⚽ Neues Spiel eingetragen';
    case 'live-start': return '🔴 Spiel läuft';
    case 'duell-entschieden': return '🎲 Spielduell entschieden';
    case 'transaction': return '💸 Neue Transaktion';
    case 'match-result': return `🏆 Spielergebnis: AEK ${data.goalsa} - ${data.goalsb} Real`;
    case 'player-ban': return '🚫 Spieler gesperrt';
    case 'financial-milestone': return '💰 Finanzmeilenstein erreicht';
    case 'achievement-unlocked': return '🏅 Achievement freigeschaltet';
    case 'system-update': return '🔄 System aktualisiert';
    default: return '90Proof';
  }
};

export const meldungText = (type, data) => {
  switch (type) {
    case 'match-created': {
      const score = `${getTeamDisplay('AEK')} ${data.goalsa || 0}:${data.goalsb || 0} ${getTeamDisplay('Real')}`;
      return `${score}${data.manofthematch ? ` · SdS: ${data.manofthematch}` : ''}`;
    }
    case 'live-start': return `${getTeamDisplay('AEK')} gegen ${getTeamDisplay('Real')}. Die App zeigt den Stand live.`;
    case 'duell-entschieden': {
      const d = data?.info?.duell;
      if (!d) return 'Ein Spielduell wurde eingetragen.';
      const team = d.teams?.[d.sieger]?.name;
      return `${d.sieger === 'alex' ? 'Alexander' : 'Philip'} gewinnt${team ? ` mit ${team}` : ''} · +${String(data.menge).replace('.', ',')} ⭐`;
    }
    case 'transaction': {
      const n = Number(data.amount) || 0;
      return `${data.team ? `${getTeamDisplay(data.team)} · ` : ''}${data.type || 'Transaktion'}: ${n > 0 ? '+' : ''}${n.toLocaleString('de-DE')} €`;
    }
    case 'match-result': return data.manofthematch ? `Spieler des Spiels: ${data.manofthematch}` : 'Spiel beendet';
    case 'player-ban': return `${data.playerName} wurde für ${data.games} Spiele gesperrt`;
    case 'financial-milestone': return `${data.team} hat ${data.amount} Mio € erreicht`;
    case 'achievement-unlocked': return `"${data.name}" - ${data.description}`;
    case 'system-update': return data.message || 'Die Anwendung wurde aktualisiert';
    default: return 'Neue Aktivität';
  }
};
