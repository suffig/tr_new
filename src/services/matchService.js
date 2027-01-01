// Match Service - comprehensive match deletion with financial reversal.
//
// IMPORTANT API CONTRACT (supabaseDb):
//   select(table, cols, { eq: {...} })  — filters MUST live in options.eq
//   update(table, data, id)             — third arg is the ROW ID
//   delete(table, id)                   — second arg is the ROW ID
// A previous version passed filter objects directly (e.g. { team: 'AEK' }) —
// those filters were silently dropped / matched nothing, so edits & deletions
// reversed finances against wrong data or not at all. Do not regress this.
import { supabaseDb, oderWirf } from '../utils/supabase';
import { wirkungDerBuchungen } from '../utils/spielBuchung';
import { verschiebeKonto } from './buchung';

/**
 * Comprehensive match deletion with financial + stats reversal.
 * Also used by the edit flow (delete old state, then re-book the edited match).
 */
export async function deleteMatch(id) {
  // --- ID normalisation & validation -------------------------------------
  if (id === null || id === undefined) throw new Error('No match ID provided for deletion');
  let matchId;
  if (typeof id === 'string') {
    matchId = parseInt(id, 10);
    if (isNaN(matchId)) throw new Error(`Invalid match ID string: "${id}"`);
  } else if (typeof id === 'bigint') {
    const n = Number(id);
    matchId = BigInt(n) === id ? n : id;
  } else if (typeof id === 'number') {
    matchId = id;
  } else {
    throw new Error(`Unsupported match ID type: ${typeof id}`);
  }
  const validNumber = typeof matchId === 'number' && Number.isInteger(matchId) && matchId > 0;
  const validBigInt = typeof matchId === 'bigint' && matchId > 0n;
  if (!validNumber && !validBigInt) throw new Error(`Invalid match ID: ${matchId}`);

  // --- 1. Load the match (across ALL versions — ids are globally unique,
  // and an old-season match must stay deletable while a newer season runs).
  const { data: matchRows, error: matchError } = await supabaseDb.select(
    'matches',
    '*',
    { eq: { id: matchId }, skipFifaFilter: true }
  );
  if (matchError) throw matchError;
  if (!matchRows || matchRows.length === 0) {
    throw new Error(`Match with ID ${matchId} not found in database`);
  }
  const match = matchRows[0];
  // All reversals target the MATCH's season, not the currently active one.
  const matchVersion = match.fifa_version || 'FC25';

  // --- 2. Load this match's transactions ---------------------------------
  const { data: transRows, error: transError } = await supabaseDb.select(
    'transactions',
    '*',
    { eq: { match_id: matchId }, skipFifaFilter: true }
  );
  if (transError) throw transError;
  const matchTransactions = transRows || [];

  // --- 3. Was das Spiel an den Konten geaendert hat -----------------------
  // Ohne Preisgeld-Buchung (Altbestand) zaehlt, was am Spiel selbst steht.
  const ohneBuchung = [['AEK', match.prizeaek], ['Real', match.prizereal]]
    .filter(([team, preis]) => preis && !matchTransactions.some((t) => t.team === team && t.type === 'Preisgeld'))
    .map(([team, preis]) => ({ team, type: 'Preisgeld', amount: preis }));
  const wirkung = wirkungDerBuchungen([...matchTransactions, ...ohneBuchung]);

  // --- 4. Delete the transactions (by their real row ids) -----------------
  for (const trans of matchTransactions) {
    const { error: delError } = await supabaseDb.delete('transactions', trans.id);
    if (delError) throw delError;
  }
  const remaining = await oderWirf(supabaseDb.select('transactions', 'id', { eq: { match_id: matchId }, skipFifaFilter: true }));
  if (remaining && remaining.length > 0) {
    throw new Error(`Transaction deletion incomplete: ${remaining.length} rows remain for match ${matchId}`);
  }

  for (const team of ['AEK', 'Real']) {
    // verschiebeKonto legt keine Zeile fuer nichts an: bei 0/0 tut es nichts.
    await verschiebeKonto(team, { balance: -wirkung[team].balance, debt: -wirkung[team].debt }, matchVersion);
  }

  // --- 5. Subtract player goals (own goals are never player stats) --------
  const parseList = (raw) => {
    try {
      if (typeof raw === 'string') return JSON.parse(raw) || [];
      if (Array.isArray(raw)) return raw;
    } catch { /* ignore */ }
    return [];
  };
  const removeGoals = async (goalslist, team) => {
    const goalCounts = {};
    for (const g of parseList(goalslist)) {
      const name = typeof g === 'object' && g !== null ? g.player : g;
      const cnt = typeof g === 'object' && g !== null ? (g.count || 1) : 1;
      if (!name || String(name).startsWith('Eigentore_')) continue;
      goalCounts[name] = (goalCounts[name] || 0) + cnt;
    }
    for (const [playerName, count] of Object.entries(goalCounts)) {
      // Version-aware: an FC25 match's scorer is the FC25 player row.
      const { data: players } = await supabaseDb.select('players', '*', {
        eq: { name: playerName, team }, skipFifaFilter: true,
      });
      if (!players || players.length === 0) {
        console.warn(`Player ${playerName} (${team}) not found for goal removal`);
        continue;
      }
      // Nur die Zeile DIESER Saison. Frueher fiel das auf players[0] zurueck —
      // seit es Altsaisons gibt (FC15), kann derselbe Name in mehreren Saisons
      // beim selben Team stehen, und das Loeschen eines aktuellen Spiels haette
      // still die Tore eines FIFA-15-Spielers verringert. Lieber nichts tun.
      const player = players.find((p) => (p.fifa_version || 'FC25') === (matchVersion || 'FC25'));
      if (!player) {
        console.warn(
          `Player ${playerName} (${team}) hat keine Zeile in ${matchVersion || 'FC25'} — ` +
          'Tore nicht zurueckgerechnet, um keine andere Saison zu veraendern'
        );
        continue;
      }
      const newGoals = Math.max(0, (player.goals || 0) - count);
      await oderWirf(supabaseDb.update('players', { goals: newGoals }, player.id));
    }
  };
  await removeGoals(match.goalslista, 'AEK');
  await removeGoals(match.goalslistb, 'Real');

  // --- 6. Reverse "Spieler des Spiels" ------------------------------------
  if (match.manofthematch) {
    let sdsTeam = null;
    const inList = (raw) => parseList(raw).some((g) =>
      (typeof g === 'object' && g !== null ? g.player : g) === match.manofthematch);
    if (inList(match.goalslista)) sdsTeam = 'AEK';
    else if (inList(match.goalslistb)) sdsTeam = 'Real';
    else {
      // Team aus der Saison DES SPIELS holen, nicht aus der gerade laufenden.
      // Sonst bestimmt beim Loeschen eines alten Spiels die FC26-Zeile das Team.
      const { data: players } = await supabaseDb.select('players', 'team,fifa_version', {
        eq: { name: match.manofthematch }, skipFifaFilter: true,
      });
      const treffer = (players || []).find(
        (p) => (p.fifa_version || 'FC25') === (matchVersion || 'FC25')
      );
      if (treffer) sdsTeam = treffer.team;
    }
    if (sdsTeam) {
      const { data: sdsRows } = await supabaseDb.select('spieler_des_spiels', '*', {
        eq: { name: match.manofthematch, team: sdsTeam }, skipFifaFilter: true,
      });
      // Wie oben: ohne Zeile in der Saison des Spiels lieber gar nichts.
      const sds = (sdsRows || []).find(
        (s) => (s.fifa_version || 'FC25') === (matchVersion || 'FC25')
      );
      if (sds) {
        await oderWirf(supabaseDb.update('spieler_des_spiels', { count: Math.max(0, (sds.count || 0) - 1) }, sds.id));
      } else if (sdsRows && sdsRows.length > 0) {
        console.warn(
          `SdS ${match.manofthematch} (${sdsTeam}) hat keine Zeile in ${matchVersion || 'FC25'} — nicht zurueckgerechnet`
        );
      }
    }
  }

  // --- 7. Delete the match record -----------------------------------------
  const { error: deleteError } = await supabaseDb.delete('matches', matchId);
  if (deleteError) throw deleteError;
  const { data: still } = await supabaseDb.select('matches', 'id', { eq: { id: matchId }, skipFifaFilter: true });
  if (still && still.length > 0) {
    throw new Error(`Match deletion failed: match ${matchId} still exists`);
  }

  // Keep open views (Finanzen, Duell, Stats) in sync without a tab switch.
  try { window.dispatchEvent(new CustomEvent('fusta-refresh')); } catch { /* no window */ }
}
