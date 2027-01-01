/**
 * Was ein Spiel mit dem Geld macht — reine Rechnung, kein Netz.
 *
 * EINE Stelle fuer Buchung, Vorschau und Rueckabwicklung. Vorher gab es die
 * Rechnung dreimal, und sie kam zu drei Ergebnissen: die Vorschau zog das
 * Preisgeld doppelt ab, und das Loeschen schrieb auch gut, was das Konto nie
 * bezahlt hatte.
 */

const TEAMS = ['AEK', 'Real'];
export const SDS_BONUS = 100_000;
const zahl = (x) => Number(x) || 0;

/** Buchungsarten, die auf finances.debt gehen; alles andere auf balance. */
export const SCHULD_ARTEN = ['Echtgeld-Ausgleich', 'Echtgeld-Ausgleich (getilgt)'];

/**
 * Festhalten, was das Konto nicht hergab. Ohne diesen Vermerk schreibt das
 * Loeschen den vollen Betrag gut, auch wenn nur ein Teil abgezogen wurde.
 */
export function mitVermerk(info, fehlt) {
  if (!fehlt) return info;
  return `${info ? `${info} ` : ''}(${fehlt.toLocaleString('de-DE')} € nicht gedeckt)`;
}

export function preisgeld(goalsa, goalsb, yellowa, reda, yellowb, redb) {
  if (goalsa === goalsb) return { prizeaek: 0, prizereal: 0, winner: null, loser: null };
  const sieg = (gegentore, gelb, rot) => 1_000_000 - gegentore * 50_000 - gelb * 20_000 - rot * 50_000;
  const niederlage = (gegentore, gelb, rot) => -(500_000 + gegentore * 50_000 + gelb * 20_000 + rot * 50_000);
  return goalsa > goalsb
    ? { winner: 'AEK', loser: 'Real', prizeaek: sieg(goalsb, yellowa, reda), prizereal: niederlage(goalsa, yellowb, redb) }
    : { winner: 'Real', loser: 'AEK', prizereal: sieg(goalsa, yellowb, redb), prizeaek: niederlage(goalsb, yellowa, reda) };
}

/**
 * 5 € Grundbetrag, dazu 1 € je 100.000 €, die das Konto nicht decken konnte.
 * @param {number} kontoVorSpiel Kontostand des Verlierers VOR Preisgeld und SdS-Bonus
 */
export function echtgeldBetrag(kontoVorSpiel, preis, sdsBonus) {
  const konto = kontoVorSpiel + (sdsBonus ? SDS_BONUS : 0);
  return 5 + Math.round(Math.max(0, Math.abs(preis) - konto) / 100_000);
}

/**
 * @param {object} e
 * @param {{AEK: object, Real: object}} e.konten Finanzzeilen VOR dem Spiel
 * @param {'AEK'|'Real'|null} e.sdsTeam Team des Spielers des Spiels
 * @returns {{buchungen: Array, konten: {AEK: object, Real: object}, echtgeld: number}}
 */
export function berechneSpiel({ konten, prizeaek, prizereal, winner, loser, sdsTeam }) {
  const preise = { AEK: prizeaek, Real: prizereal };
  const neu = {};
  const buchungen = [];

  if (TEAMS.includes(sdsTeam)) {
    buchungen.push({ type: 'SdS Bonus', team: sdsTeam, amount: SDS_BONUS, info: 'SdS Bonus' });
  }
  for (const team of TEAMS) {
    const roh = zahl(konten[team]?.balance) + (sdsTeam === team ? SDS_BONUS : 0) + preise[team];
    neu[team] = { balance: Math.max(0, roh), debt: zahl(konten[team]?.debt) };
    if (preise[team] !== 0) {
      const fehlt = Math.max(0, -roh);
      buchungen.push({
        type: 'Preisgeld', team, amount: preise[team],
        info: mitVermerk('Preisgeld', fehlt),
      });
    }
  }

  let echtgeld = 0;
  if (winner && loser) {
    echtgeld = echtgeldBetrag(zahl(konten[loser]?.balance), preise[loser], sdsTeam === loser);
    // Was der Sieger dem Verlierer noch schuldet, wird zuerst verrechnet.
    const verrechnet = Math.min(neu[winner].debt, echtgeld);
    const rest = echtgeld - verrechnet;
    neu[winner].debt -= verrechnet;
    neu[loser].debt += rest;
    if (rest > 0) {
      buchungen.push({ type: SCHULD_ARTEN[0], team: loser, amount: rest, info: SCHULD_ARTEN[0] });
    }
    if (verrechnet > 0) {
      buchungen.push({ type: SCHULD_ARTEN[1], team: winner, amount: -verrechnet, info: SCHULD_ARTEN[1] });
    }
  }
  return { buchungen, konten: neu, echtgeld };
}

/** Gegenstueck zu mitVermerk. null = kein Vermerk. */
export function nichtGedeckt(t) {
  const m = /\(([\d.]+) € nicht gedeckt\)/.exec(t.info || '');
  return m ? Number(m[1].replace(/\./g, '')) : null;
}

/**
 * Was die Buchungen eines Spiels an den Konten geaendert haben, je Team.
 *
 * Spiele von vor dem Vermerk: der ungedeckte Teil steckt im Echtgeld — jeder
 * Euro ueber den 5 € Grundbetrag steht fuer 100.000 €. Das ist auf 50.000 €
 * genau; vorher wurde die ganze Strafe gutgeschrieben, auch wenn das Konto
 * laengst leer war, und Bearbeiten hat Geld erfunden.
 */
export function wirkungDerBuchungen(buchungen) {
  const ausgleich = buchungen
    .filter((t) => SCHULD_ARTEN.includes(t.type))
    .reduce((s, t) => s + Math.abs(zahl(t.amount)), 0);
  const geschaetzt = Math.max(0, ausgleich - 5) * 100_000;

  const raus = { AEK: { balance: 0, debt: 0 }, Real: { balance: 0, debt: 0 } };
  for (const t of buchungen) {
    const konto = raus[t.team];
    if (!konto) continue;
    const betrag = zahl(t.amount);
    if (SCHULD_ARTEN.includes(t.type)) { konto.debt += betrag; continue; }
    const offen = t.type === 'Preisgeld' && betrag < 0
      ? Math.min(-betrag, nichtGedeckt(t) ?? geschaetzt) : 0;
    konto.balance += betrag + offen;
  }
  return raus;
}
