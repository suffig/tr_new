import { expect, it } from 'vitest';
import { LEER, beendeRunde, letztesSpiel, neueRunde, nimmZurueck, trageEin } from '../src/utils/blackjack';

const spiele = (n, d = LEER) => Array.from({ length: n }).reduce((x) => trageEin(x, 'philip', 5, 'P'), d);

it('der erste Eintrag startet die Runde, der zehnte legt sie ab', () => {
  expect(spiele(9).currentRound.games).toHaveLength(9);
  const d = spiele(10);
  expect(d.rounds).toHaveLength(1);
  expect(d.rounds[0]).toMatchObject({ gamesCount: 10, philipTotal: 50, alexanderTotal: 0 });
  expect(d.currentRound).toMatchObject({ active: false, roundNumber: 2 });
});
it('Zurücknehmen stellt Konto und Zähler wieder her', () => {
  const d = nimmZurueck(trageEin(spiele(2), 'alexander', 7.5, 'A'));
  expect(d.alexander.balance).toBe(0);
  expect(d.philip.balance).toBe(10);
  expect(d.gameCounter).toBe(2);
});
it('Zurücknehmen öffnet die abgelegte Runde, auch wenn die nächste leer läuft', () => {
  for (const d of [spiele(10), neueRunde(spiele(10))]) {
    const z = nimmZurueck(d);
    expect(z.rounds).toHaveLength(0);
    expect(z.currentRound).toMatchObject({ active: true, roundNumber: 1 });
    expect(z.currentRound.games).toHaveLength(9);
    expect(z.philip.balance).toBe(45);
  }
});
it('Unentschieden zählt als Spiel, ändert aber kein Konto', () => {
  const d = trageEin(LEER, null, 0, 'U');
  expect(d.gameCounter).toBe(1);
  expect(nimmZurueck(d).gameCounter).toBe(0);
});
it('leere Runde und leerer Zähler bleiben ohne Spuren', () => {
  expect(beendeRunde(neueRunde(LEER)).rounds).toHaveLength(0);
  expect(letztesSpiel(LEER)).toBe(null);
  expect(nimmZurueck(LEER)).toBe(LEER);
});
