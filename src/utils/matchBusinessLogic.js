// Ein Spiel speichern — mit allem, was daran haengt: Geld, Tore, SdS, Sperren.
import { addShotsFromNewMatch } from './alcoholCalculatorPersistence';
import { nimmSpielZurueck, toreJeSpieler } from '../services/matchService';
import { getCurrentFifaVersion } from './fifaVersionManager';
import { berechneSpiel, echtgeldBetrag, preisgeld } from './spielBuchung';
import { istNetzfehler, mitStapel, neuerVorgang } from './stapel';

const TEAMS = ['AEK', 'Real'];
const ganz = (x) => parseInt(x, 10) || 0;

export class MatchBusinessLogic {
  static calculatePrizeMoney = preisgeld;
  static calculateEchtgeldBetrag = echtgeldBetrag;

  /**
   * @param {object} matchData
   * @param {number|null} [matchData.editId] bestehendes Spiel ersetzen
   * @param {string|null} [matchData.editVersion] dessen Saison, falls die Zeile
   *   nach einem abgebrochenen Versuch schon weg ist
   * @param {string} [matchData.saison] Saison eines neuen Spiels, sonst die laufende
   * @param {string} [matchData.vorgang] Kennung; dieselbe beim Nachreichen benutzen
   * @returns {Promise<{success: true, matchId: number, message: string, warnungen: string[]}>}
   *   Scheitert es am Netz, traegt der Fehler `netz: true`: es ist sicher, denselben
   *   Vorgang spaeter noch einmal zu schicken.
   */
  static async submitMatch(matchData) {
    const {
      date, teama = 'AEK', teamb = 'Real',
      goalslista = [], goalslistb = [], ownGoalsA = 0, ownGoalsB = 0,
      manofthematch, editId = null, editVersion = null, vorgang = neuerVorgang(),
    } = matchData;
    const goalsa = ganz(matchData.goalsa), goalsb = ganz(matchData.goalsb);
    const karten = {
      yellowa: ganz(matchData.yellowa), reda: ganz(matchData.reda),
      yellowb: ganz(matchData.yellowb), redb: ganz(matchData.redb),
    };
    const geld = preisgeld(goalsa, goalsb, karten.yellowa, karten.reda, karten.yellowb, karten.redb);

    // Eigentore stehen in der Liste des GEGNERS, fuer den sie zaehlen.
    const listeA = ownGoalsB > 0 ? [...goalslista, { player: 'Eigentore_Real', count: ownGoalsB }] : goalslista;
    const listeB = ownGoalsA > 0 ? [...goalslistb, { player: 'Eigentore_AEK', count: ownGoalsA }] : goalslistb;

    let ergebnis;
    try {
      ergebnis = await mitStapel(async (s) => {
        let saison = editVersion || matchData.saison || getCurrentFifaVersion();
        if (editId) {
          const [alt] = await s.lies('matches', { id: editId });
          // Ein altes Spiel bleibt in seiner Saison.
          if (alt) {
            saison = alt.fifa_version || saison;
            await nimmSpielZurueck(s, alt);
          }
        }

        const match = s.neu('matches', {
          date, teama, teamb, goalsa, goalsb,
          goalslista: listeA, goalslistb: listeB, ...karten,
          manofthematch: manofthematch || null,
          prizeaek: geld.prizeaek, prizereal: geld.prizereal,
          fifa_version: saison,
        });

        const spieler = await s.lies('players', { fifa_version: saison });
        const sdsTeam = spieler.find((p) => p.name === manofthematch)?.team ?? null;
        await this.bucheGeld(s, { geld, sdsTeam, match });
        for (const [team, liste] of [['AEK', listeA], ['Real', listeB]]) {
          for (const [name, anzahl] of Object.entries(toreJeSpieler(liste))) {
            const p = spieler.find((x) => x.name === name && x.team === team);
            if (p) s.aendere('players', p.id, { goals: (p.goals || 0) + anzahl });
          }
        }
        if (sdsTeam) {
          const wer = { name: manofthematch, team: sdsTeam, fifa_version: saison };
          const [z] = await s.lies('spieler_des_spiels', wer);
          if (z) s.aendere('spieler_des_spiels', z.id, { count: (z.count || 0) + 1 });
          else s.neu('spieler_des_spiels', { ...wer, count: 1 });
        }
        // Nur ein NEUES Spiel sitzt eine Sperre ab, sonst verkuerzte jede
        // Tippfehler-Korrektur alle Sperren.
        if (!editId) {
          for (const b of await s.lies('bans', { fifa_version: saison })) {
            if ((b.matchesserved || 0) < b.totalgames) {
              s.aendere('bans', b.id, { matchesserved: (b.matchesserved || 0) + 1 });
            }
          }
        }
        return match.id;
      }, vorgang);
    } catch (error) {
      console.error('Error in submitMatch:', error);
      throw Object.assign(new Error(`Spiel nicht gespeichert: ${error.message}`),
        { netz: istNetzfehler(error) && !error.unklar });
    }

    const matchId = ergebnis.ids[ergebnis.wert];
    if (!editId) addShotsFromNewMatch({ id: matchId, goalsa, goalsb, date });
    try { window.dispatchEvent(new CustomEvent('fusta-refresh')); } catch { /* kein DOM */ }
    return {
      success: true, matchId, warnungen: ergebnis.warnungen,
      message: `Spiel ${goalsa}:${goalsb} ${editId ? 'geändert' : 'eingetragen'}`,
    };
  }

  static async bucheGeld(s, { geld, sdsTeam, match }) {
    const saison = match.fifa_version;
    const finanzen = await s.lies('finances', { fifa_version: saison });
    const zeilen = Object.fromEntries(TEAMS.map((t) => [t, finanzen.find((f) => f.team === t)]));
    const { buchungen, konten } = berechneSpiel({ ...geld, konten: zeilen, sdsTeam });
    for (const b of buchungen) {
      s.neu('transactions', { ...b, date: match.date, match_id: match.id, fifa_version: saison });
    }
    for (const team of TEAMS) {
      if (zeilen[team]) s.aendere('finances', zeilen[team].id, konten[team]);
      else s.neu('finances', { team, ...konten[team], fifa_version: saison });
    }
  }
}
