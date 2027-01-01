// Was nach einem eigenen Eintrag gemeldet wird: hier in der App, beim anderen per Push.
import { markSelfInsert } from './selfActivity';
import { sendePush } from './push';
import { triggerNotification } from '../components/NotificationSystem';

export function meldeNeuesSpiel(spiel, matchId) {
  // Das Realtime-Echo des eigenen Eintrags nicht noch einmal melden.
  markSelfInsert('matches', matchId);
  const { goalsa, goalsb, manofthematch, date } = spiel;
  triggerNotification('match-created', { matchId: matchId || 'latest', date, goalsa, goalsb, manofthematch });
  sendePush('match-created', { goalsa, goalsb, manofthematch });
}
