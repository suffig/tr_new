/** Spieltage als Monatsblatt. Reine Rechnung mit Datumstexten „JJJJ-MM-TT". */
const zwei = (n) => String(n).padStart(2, '0');

/** Ein Monat „JJJJ-MM" als Wochen, Montag zuerst. Plaetze ausserhalb sind null. */
export function monatsblatt(monat) {
  const [j, m] = monat.split('-').map(Number);
  const tage = new Date(j, m, 0).getDate();
  const vorlauf = (new Date(j, m - 1, 1).getDay() + 6) % 7;
  const plaetze = [
    ...Array(vorlauf).fill(null),
    ...Array.from({ length: tage }, (_, i) => `${monat}-${zwei(i + 1)}`),
  ];
  while (plaetze.length % 7) plaetze.push(null);
  return Array.from({ length: plaetze.length / 7 }, (_, i) => plaetze.slice(i * 7, i * 7 + 7));
}

/** Wer an einem Tag mehr Spiele gewonnen hat: 'AEK', 'Real' oder null bei Gleichstand. */
export function tagessieger(spiele) {
  const stand = spiele.reduce((s, m) => s + Math.sign((m.goalsa || 0) - (m.goalsb || 0)), 0);
  return stand > 0 ? 'AEK' : stand < 0 ? 'Real' : null;
}
