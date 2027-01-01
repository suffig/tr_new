// Ein Spiel speichern — mit allem, was daran haengt: Geld, Tore, SdS, Sperren.
import { supabaseDb, oderWirf } from './supabase';
import { addShotsFromNewMatch } from './alcoholCalculatorPersistence';
import { deleteMatch } from '../services/matchService';
import { getCurrentFifaVersion } from './fifaVersionManager';
import { berechneSpiel, echtgeldBetrag, preisgeld } from './spielBuchung';

const TEAMS = ['AEK', 'Real'];
const ganz = (x) => parseInt(x, 10) || 0;
const istEigentor = (name) => String(name || '').startsWith('Eigentore_');

/** Zeilen GENAU dieser Saison — auch wenn die App gerade eine andere zeigt. */
const ausSaison = (tabelle, saison, eq = {}) => oderWirf(supabaseDb.select(tabelle, '*', {
  eq: { ...eq, fifa_version: saison }, skipFifaFilter: true,
}));

export class MatchBusinessLogic {
  static calculatePrizeMoney = preisgeld;
  static calculateEchtgeldBetrag = echtgeldBetrag;

  /**
   * @param {object} matchData
   * @param {number|null} [matchData.editId] bestehendes Spiel ersetzen
   * @param {string|null} [matchData.editVersion] dessen Saison, falls die Zeile
   *   nach einem abgebrochenen Versuch schon weg ist
   * @returns {Promise<{success: true, matchId: number, message: string, warnungen: string[]}>}
   */
  static async submitMatch(matchData) {
    const {
      date, teama = 'AEK', teamb = 'Real',
      goalslista = [], goalslistb = [], ownGoalsA = 0, ownGoalsB = 0,
      manofthematch, editId = null, editVersion = null,
    } = matchData;
    const goalsa = ganz(matchData.goalsa), goalsb = ganz(matchData.goalsb);
    const karten = {
      yellowa: ganz(matchData.yellowa), reda: ganz(matchData.reda),
      yellowb: ganz(matchData.yellowb), redb: ganz(matchData.redb),
    };

    try {
      const geld = preisgeld(goalsa, goalsb, karten.yellowa, karten.reda, karten.yellowb, karten.redb);

      let saison = editVersion || getCurrentFifaVersion();
      if (editId) {
        const [alt] = await oderWirf(supabaseDb.select('matches', '*', { eq: { id: editId }, skipFifaFilter: true }));
        // Ein altes Spiel bleibt in seiner Saison.
        if (alt) saison = alt.fifa_version || saison;
        // Erst pruefen, ob alles lesbar ist. Danach wird geloescht.
        await ausSaison('players', saison);
        if (alt) await deleteMatch(editId);
      }

      // ALLES lesen, bevor etwas geschrieben wird: faellt das Netz hier aus,
      // ist noch nichts passiert.
      const spieler = await ausSaison('players', saison);
      const finanzen = await ausSaison('finances', saison);

      // Eigentore stehen in der Liste des GEGNERS, fuer den sie zaehlen.
      // Sie wurden frueher berechnet, aber nie gespeichert.
      const listeA = ownGoalsB > 0 ? [...goalslista, { player: 'Eigentore_Real', count: ownGoalsB }] : goalslista;
      const listeB = ownGoalsA > 0 ? [...goalslistb, { player: 'Eigentore_AEK', count: ownGoalsA }] : goalslistb;

      const match = await oderWirf(supabaseDb.insert('matches', {
        date, teama, teamb, goalsa, goalsb,
        goalslista: listeA, goalslistb: listeB, ...karten,
        manofthematch: manofthematch || null,
        prizeaek: geld.prizeaek, prizereal: geld.prizereal,
        fifa_version: saison,
      }));
      const matchId = match?.id;

      // Ab hier steht das Spiel. Ein Fehler darf jetzt nicht mehr "nicht
      // gespeichert" heissen — wer es daraufhin noch einmal eintraegt, hat es
      // doppelt. Jeder Schritt meldet sich einzeln.
      const warnungen = [];
      const schritt = async (name, fn) => {
        try { await fn(); } catch (e) {
          console.error(`${name}:`, e);
          warnungen.push(`${name}: ${e.message}`);
        }
      };

      await schritt('Finanzen', () => this.bucheGeld({
        geld, finanzen, spieler, manofthematch, matchId, date, saison,
      }));
      await schritt('Torschützen', async () => {
        await this.zaehleTore(listeA, 'AEK', spieler);
        await this.zaehleTore(listeB, 'Real', spieler);
      });
      if (manofthematch) {
        await schritt('Spieler des Spiels', () => this.zaehleSds(manofthematch, spieler, saison));
      }
      // Nur ein NEUES Spiel sitzt eine Sperre ab. Vorher lief das auch beim
      // Bearbeiten: wer einen Tippfehler korrigierte, verkuerzte jede Sperre.
      if (!editId) {
        await schritt('Sperren', () => this.sitzeSperrenAb(saison));
        addShotsFromNewMatch({ id: matchId, goalsa, goalsb, date });
      }

      try { window.dispatchEvent(new CustomEvent('fusta-refresh')); } catch { /* kein DOM */ }
      return {
        success: true, matchId, warnungen,
        message: `Spiel ${goalsa}:${goalsb} ${editId ? 'geändert' : 'eingetragen'}`,
      };
    } catch (error) {
      console.error('Error in submitMatch:', error);
      throw new Error(`Spiel nicht gespeichert: ${error.message}`);
    }
  }

  static async bucheGeld({ geld, finanzen, spieler, manofthematch, matchId, date, saison }) {
    const zeilen = Object.fromEntries(TEAMS.map((t) => [t, finanzen.find((f) => f.team === t)]));
    const sdsTeam = spieler.find((p) => p.name === manofthematch)?.team ?? null;
    const { buchungen, konten } = berechneSpiel({ ...geld, konten: zeilen, sdsTeam });

    for (const b of buchungen) {
      await oderWirf(supabaseDb.insert('transactions', { ...b, date, match_id: matchId, fifa_version: saison }));
    }
    for (const team of TEAMS) {
      const alt = zeilen[team];
      if (!alt) {
        await oderWirf(supabaseDb.insert('finances', { team, ...konten[team], fifa_version: saison }));
      } else if (alt.balance !== konten[team].balance || (alt.debt || 0) !== konten[team].debt) {
        await oderWirf(supabaseDb.update('finances', konten[team], alt.id));
      }
    }
  }

  static async zaehleTore(liste, team, spieler) {
    const tore = {};
    for (const g of liste) {
      // Aeltere Spiele kennen blosse Namen statt { player, count }.
      const name = typeof g === 'object' ? g?.player : g;
      if (!name || istEigentor(name)) continue;
      tore[name] = (tore[name] || 0) + (typeof g === 'object' ? g.count || 1 : 1);
    }
    for (const [name, anzahl] of Object.entries(tore)) {
      const p = spieler.find((s) => s.name === name && s.team === team);
      if (p) await oderWirf(supabaseDb.update('players', { goals: (p.goals || 0) + anzahl }, p.id));
    }
  }

  static async zaehleSds(name, spieler, saison) {
    const team = spieler.find((p) => p.name === name)?.team;
    if (!team) return;
    const [alt] = await ausSaison('spieler_des_spiels', saison, { name, team });
    await oderWirf(alt
      ? supabaseDb.update('spieler_des_spiels', { count: (alt.count || 0) + 1 }, alt.id)
      : supabaseDb.insert('spieler_des_spiels', { name, team, count: 1, fifa_version: saison }));
  }

  static async sitzeSperrenAb(saison) {
    for (const ban of await ausSaison('bans', saison)) {
      if ((ban.matchesserved || 0) < ban.totalgames) {
        await oderWirf(supabaseDb.update('bans', { matchesserved: (ban.matchesserved || 0) + 1 }, ban.id));
      }
    }
  }
}
