/** Der Blackjack-Zaehler: reine Rechnung, gespeichert wird im Alkohol-Bereich. */
export const SPIELE_JE_RUNDE = 10;

export const LEER = {
  alexander: { balance: 0, totalEarnings: 0 },
  philip: { balance: 0, totalEarnings: 0 },
  gameCounter: 0,
  rounds: [],
  currentRound: { active: false, roundNumber: 1, games: [], startTime: null },
};

const jetzt = () => new Date().toISOString();
const summe = (spiele, person) => spiele.filter((g) => g.player === person).reduce((s, g) => s + g.amount, 0);
const buche = (konto, betrag) => ({ balance: konto.balance + betrag, totalEarnings: konto.totalEarnings + betrag });

export const neueRunde = (d) => ({
  ...d, currentRound: { active: true, roundNumber: d.rounds.length + 1, games: [], startTime: jetzt() },
});

/** Die laufende Runde ablegen. Eine ohne Spiele verschwindet. */
export function beendeRunde(d) {
  const r = d.currentRound;
  if (!r.active) return d;
  const rounds = r.games.length ? [...d.rounds, {
    id: Date.now(), roundNumber: r.roundNumber, games: r.games, startTime: r.startTime, endTime: jetzt(),
    gamesCount: r.games.length, alexanderTotal: summe(r.games, 'alexander'), philipTotal: summe(r.games, 'philip'),
  }] : d.rounds;
  return { ...d, rounds, currentRound: { active: false, roundNumber: rounds.length + 1, games: [], startTime: null } };
}

/** Ein Spiel eintragen; `person` null heisst unentschieden. Nach zehn Spielen endet die Runde. */
export function trageEin(d, person, betrag, description) {
  const mit = d.currentRound.active ? d : neueRunde(d);
  const nr = d.gameCounter + 1;
  const spiel = { id: `${Date.now()}-${nr}`, gameNumber: nr, player: person, amount: betrag, timestamp: jetzt(), description };
  const neu = {
    ...mit,
    ...(person ? { [person]: buche(d[person], betrag) } : {}),
    gameCounter: nr,
    currentRound: { ...mit.currentRound, games: [...mit.currentRound.games, spiel] },
  };
  return neu.currentRound.games.length >= SPIELE_JE_RUNDE ? beendeRunde(neu) : neu;
}

/** Das zuletzt eingetragene Spiel, auch wenn seine Runde schon abgelegt ist. */
export const letztesSpiel = (d) => d.currentRound.games.at(-1) || d.rounds.at(-1)?.games.at(-1) || null;

/** Es zuruecknehmen. Lag es in einer abgelegten Runde, laeuft die wieder. */
export function nimmZurueck(d) {
  const spiel = letztesSpiel(d);
  if (!spiel) return d;
  const offen = d.currentRound.games.length > 0;
  const runde = offen ? d.currentRound : d.rounds.at(-1);
  return {
    ...d,
    ...(spiel.player ? { [spiel.player]: buche(d[spiel.player], -spiel.amount) } : {}),
    gameCounter: Math.max(0, d.gameCounter - 1),
    rounds: offen ? d.rounds : d.rounds.slice(0, -1),
    currentRound: { active: true, roundNumber: runde.roundNumber, games: runde.games.slice(0, -1), startTime: runde.startTime },
  };
}
