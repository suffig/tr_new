// Einzelne Buchungen: eintragen und loeschen, jeweils MIT Kontostand.
import { SCHULD_ARTEN, mitVermerk, nichtGedeckt } from '../utils/spielBuchung';
import { getCurrentFifaVersion } from '../utils/fifaVersionManager';
import { mitStapel } from '../utils/stapel';
import { lege } from '../utils/papierkorb';

/** Konten eines Teams verschieben. Unter null geht keines. */
export async function verschiebeKonto(stapel, team, { balance = 0, debt = 0 }, saison) {
  if (!balance && !debt) return;
  const [fin] = await stapel.lies('finances', { team, fifa_version: saison });
  const neu = {
    balance: Math.max(0, (Number(fin?.balance) || 0) + balance),
    debt: Math.max(0, (Number(fin?.debt) || 0) + debt),
  };
  if (fin) stapel.aendere('finances', fin.id, neu);
  else stapel.neu('finances', { team, ...neu, fifa_version: saison });
}

const pruefe = (warnungen) => {
  if (warnungen.length) throw new Error(`Nur teilweise gebucht, bitte Kontostand prüfen. ${warnungen.join(' · ')}`);
};

/**
 * @param {object} t Zeile fuer `transactions`; amount in ganzen Euro mit Vorzeichen
 * @returns {Promise<{buchung: object, gekappt: number}>} gekappt: was das Konto nicht hergab
 */
export async function buche(t) {
  const saison = t.fifa_version || getCurrentFifaVersion();
  const schuld = SCHULD_ARTEN.includes(t.type);
  const { wert, ids, warnungen } = await mitStapel(async (s) => {
    const [fin] = await s.lies('finances', { team: t.team, fifa_version: saison });
    const gekappt = schuld ? 0 : Math.max(0, -((Number(fin?.balance) || 0) + t.amount));
    const buchung = s.neu('transactions', { ...t, fifa_version: saison, info: mitVermerk(t.info, gekappt) });
    await verschiebeKonto(s, t.team, schuld ? { debt: t.amount } : { balance: t.amount }, saison);
    return { buchung, gekappt };
  });
  pruefe(warnungen);
  return { buchung: { ...wert.buchung, id: ids[wert.buchung.id] }, gekappt: wert.gekappt };
}

/**
 * Loeschen nimmt zurueck, was das Eintragen am Konto geaendert hat.
 * @returns {Promise<number|undefined>} id im Papierkorb
 */
export async function loescheBuchung(t) {
  const { wert, ids, warnungen } = await mitStapel(async (s) => {
    const [zeile] = await s.lies('transactions', { id: t.id });
    if (!zeile) throw new Error('Die Buchung ist schon gelöscht.');
    const saison = zeile.fifa_version || getCurrentFifaVersion();
    const betrag = Number(zeile.amount) || 0;
    s.loesche('transactions', zeile.id);
    await verschiebeKonto(s, zeile.team,
      SCHULD_ARTEN.includes(zeile.type) ? { debt: -betrag } : { balance: -(betrag + (nichtGedeckt(zeile) || 0)) },
      saison);
    return lege(s, {
      art: 'Buchung', saison,
      titel: `${zeile.info || zeile.type}: ${betrag.toLocaleString('de-DE')} €`,
    });
  });
  pruefe(warnungen);
  return ids[wert];
}

/**
 * Ein Betrag, den ein Team dem anderen in echtem Geld schuldet, ohne Spiel
 * dahinter. Was der Glaeubiger selbst noch schuldet, wird zuerst verrechnet,
 * genau wie beim Echtgeld-Ausgleich nach einem Spiel.
 * @param {number} p.betrag ganze Euro
 * @returns {Promise<object[]>} die Buchungen, fuer „Rueckgaengig"
 */
export async function bucheSchuld({ schuldner, betrag, info, date }) {
  const saison = getCurrentFifaVersion();
  const glaeubiger = schuldner === 'AEK' ? 'Real' : 'AEK';
  const { wert, ids, warnungen } = await mitStapel(async (s) => {
    const [fin] = await s.lies('finances', { team: glaeubiger, fifa_version: saison });
    const verrechnet = Math.min(Number(fin?.debt) || 0, betrag);
    const zeilen = [
      [SCHULD_ARTEN[0], schuldner, betrag - verrechnet],
      [SCHULD_ARTEN[1], glaeubiger, -verrechnet],
    ].filter((z) => z[2]);
    const neu = [];
    for (const [type, team, amount] of zeilen) {
      neu.push(s.neu('transactions', { date, type, team, amount, info, match_id: null, fifa_version: saison }));
      await verschiebeKonto(s, team, { debt: amount }, saison);
    }
    return neu;
  });
  pruefe(warnungen);
  return wert.map((z) => ({ ...z, id: ids[z.id] }));
}
