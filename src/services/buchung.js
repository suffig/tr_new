// Einzelne Buchungen: eintragen und loeschen, jeweils MIT Kontostand.
import { supabaseDb, oderWirf } from '../utils/supabase';
import { SCHULD_ARTEN, mitVermerk, nichtGedeckt } from '../utils/spielBuchung';
import { getCurrentFifaVersion } from '../utils/fifaVersionManager';

export async function finanzZeile(team, saison) {
  const [zeile] = await oderWirf(supabaseDb.select('finances', '*', {
    eq: { team, fifa_version: saison }, skipFifaFilter: true,
  }));
  return zeile || null;
}

/** Konten eines Teams verschieben. Unter null geht keines. */
export async function verschiebeKonto(team, { balance = 0, debt = 0 }, saison) {
  if (!balance && !debt) return;
  const fin = await finanzZeile(team, saison);
  const neu = {
    balance: Math.max(0, (Number(fin?.balance) || 0) + balance),
    debt: Math.max(0, (Number(fin?.debt) || 0) + debt),
  };
  await oderWirf(fin
    ? supabaseDb.update('finances', neu, fin.id)
    : supabaseDb.insert('finances', { team, ...neu, fifa_version: saison }));
}

/**
 * @param {object} t Zeile fuer `transactions`; amount in ganzen Euro mit Vorzeichen
 * @returns {Promise<{buchung: object, gekappt: number}>} gekappt: was das Konto nicht hergab
 */
export async function buche(t) {
  const saison = t.fifa_version || getCurrentFifaVersion();
  const schuld = SCHULD_ARTEN.includes(t.type);
  // Erst lesen: ohne lesbares Konto wird gar nichts gebucht.
  const fin = await finanzZeile(t.team, saison);
  const gekappt = schuld ? 0 : Math.max(0, -((Number(fin?.balance) || 0) + t.amount));
  const buchung = await oderWirf(supabaseDb.insert('transactions', {
    ...t, fifa_version: saison, info: mitVermerk(t.info, gekappt),
  }));
  await verschiebeKonto(t.team, schuld ? { debt: t.amount } : { balance: t.amount }, saison);
  return { buchung, gekappt };
}

/** Loeschen nimmt zurueck, was das Eintragen am Konto geaendert hat. */
export async function loescheBuchung(t) {
  const saison = t.fifa_version || getCurrentFifaVersion();
  await finanzZeile(t.team, saison);
  await oderWirf(supabaseDb.delete('transactions', t.id));
  const betrag = Number(t.amount) || 0;
  await verschiebeKonto(t.team,
    SCHULD_ARTEN.includes(t.type) ? { debt: -betrag } : { balance: -(betrag + (nichtGedeckt(t) || 0)) },
    saison);
}
