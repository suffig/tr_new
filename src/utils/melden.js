// Der andere erfaehrt es per Push. Hier steht schon die Meldung zum Eintragen.
import { markSelfInsert } from './selfActivity';
import { sendePush } from './push';

export function meldeNeuesSpiel(spiel, matchId) {
  // Das Realtime-Echo des eigenen Eintrags nicht noch einmal melden.
  markSelfInsert('matches', matchId);
  const { goalsa, goalsb, manofthematch } = spiel;
  sendePush('match-created', { goalsa, goalsb, manofthematch });
}
