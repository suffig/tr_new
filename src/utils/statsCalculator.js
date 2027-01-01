import { getTeamDisplay } from '../constants/teams';

// Enhanced Statistics Calculator Class (ported from vanilla JS)
// Exportiert, damit die Rechnung pruefbar ist: hier entstehen die Zahlen, die
// in der Statistik stehen — die gehoeren testbar und nicht nur ansehbar.
export class StatsCalculator {
  constructor(matches, players, bans, spielerDesSpiels) {
    this.matches = matches || [];
    this.players = players || [];
    this.bans = bans || [];
    this.spielerDesSpiels = spielerDesSpiels || [];
    this.aekPlayers = (players || []).filter(p => p.team === "AEK");
    this.realPlayers = (players || []).filter(p => p.team === "Real");
  }

  calculateTeamRecords() {
    const aekRecord = { wins: 0, losses: 0 };
    const realRecord = { wins: 0, losses: 0 };

    this.matches.forEach(match => {
      const aekGoals = match.goalsa || 0;
      const realGoals = match.goalsb || 0;

      if (aekGoals > realGoals) {
        aekRecord.wins++;
        realRecord.losses++;
      } else if (realGoals > aekGoals) {
        realRecord.wins++;
        aekRecord.losses++;
      }
    });

    return { aek: aekRecord, real: realRecord };
  }

  calculateRecentForm(teamCount = 5) {
    const recentMatches = this.matches.slice(-teamCount);
    const aekForm = [];
    const realForm = [];

    recentMatches.forEach(match => {
      const aekGoals = match.goalsa || 0;
      const realGoals = match.goalsb || 0;

      if (aekGoals > realGoals) {
        aekForm.push('W');
        realForm.push('L');
      } else if (realGoals > aekGoals) {
        aekForm.push('L');
        realForm.push('W');
      } else {
        // Hier stand "FIFA games cannot end in draws" — stimmt fuer diese App
        // nicht, Remis werden sehr wohl erfasst (siehe Duell-Bilanz). Sie
        // fielen dadurch stillschweigend aus der Form heraus: "letzte 5" zeigte
        // die letzten fuenf ENTSCHIEDENEN Spiele, nicht die letzten fuenf.
        aekForm.push('D');
        realForm.push('D');
      }
    });

    return { aek: aekForm, real: realForm };
  }

  calculatePlayerStats() {
    // For SdS calculation, assume all players played all games
    const totalMatches = this.matches.length;
    
    return this.players.map(player => {
      // Count actual matches played for goal calculation
      // Spiele MIT Tor — anders als "Einsaetze" steht das wirklich in den
      // Daten: jedes Spiel fuehrt seine Torschuetzen.
      const trefferSpiele = this.countMatchesWithGoal(player.name, player.team);
      const bestesSpiel = this.bestesEinzelspiel(player.name, player.team);
      const playerBans = this.bans.filter(b => b.player_id === player.id);
      
      const sdsRecord = this.spielerDesSpiels.find(sds => 
        sds.name === player.name && sds.team === player.team
      );
      const sdsCount = sdsRecord ? (sdsRecord.count || 0) : 0;
      
      // Zwei unabhaengige Quellen: die Spalte players.goals und die Summe aus
      // den Torschuetzenlisten. Fuer die importierten Altsaisons gibt es nur
      // die erste (dort wurden nur Gesamtzahlen ueberliefert, keine Spiele),
      // fuer die laufende Saison die zweite. Deshalb das Maximum.
      //
      // Wenn beide auseinanderlaufen, ist das aber kein Rundungsproblem,
      // sondern eine Luecke in den Torschuetzenlisten — und die gehoert
      // sichtbar gemacht. Sonst steht in der Karte "7 Tore, trifft in 2
      // Spielen, bestes Spiel 2 Tore", und das kann nicht alles stimmen.
      const matchGoals = this.countPlayerGoalsFromMatches(player.name, player.team);
      const dbGoals = player.goals || 0;
      const actualGoals = Math.max(dbGoals, matchGoals);
      const ohneZuordnung = Math.max(0, actualGoals - matchGoals);
      
      return {
        ...player,
        goals: actualGoals,
        totalMatches, // Gesamtzahl der Spiele — fuer die SdS-Quote
        sdsCount,
        // In wie vielen Spielen er getroffen hat, und wie oft dann im Schnitt.
        // Beides ist aus den Torschuetzenlisten belegt und braucht keine
        // Annahme darueber, wer aufgestellt war.
        trefferSpiele,
        // Fuer die Rate nur die Tore, die auch einem Spiel zugeordnet sind —
        // sonst teilte man importierte Gesamtzahlen durch erfasste Spiele.
        toreJeTrefferSpiel: trefferSpiele > 0 ? matchGoals / trefferSpiele : null,
        bestesSpiel,
        matchGoals,
        ohneZuordnung,
        totalBans: playerBans.length,
        disciplinaryScore: this.calculateDisciplinaryScore(playerBans),
        // Anteil NUR, wenn er ueberhaupt berechenbar ist. Im Umfang "Alle
        // Saisons" zaehlen Auszeichnungen aus Saisons mit, die gar keine
        // einzelnen Spiele beitragen (die Altsaisons haben Auszeichnungen,
        // aber keine Spielzeilen) — dann steht mehr im Zaehler als im Nenner
        // und es kam "200,0 % der Spiele" heraus. Lieber keine Quote als eine
        // unmoegliche: null heisst "nicht berechenbar", die Anzeige laesst sie
        // dann weg und zeigt die reine Anzahl.
        sdsPercentage: totalMatches > 0 && sdsCount <= totalMatches
          ? ((sdsCount / totalMatches) * 100).toFixed(1)
          : null
      };
    }).sort((a, b) => (b.goals || 0) - (a.goals || 0));
  }

  /**
   * Wie viele Tore des Spielers stehen in den Torschuetzenlisten?
   *
   * Hier stand die Parserlogik ein zweites Mal, und mit demselben Fehler wie
   * in torschuetzen(): gezaehlt wurde nur bei playerTeam === 'AEK' oder
   * 'Real'. Wer inzwischen bei "Ehemalige" gefuehrt wird, kam damit auf 0 —
   * obwohl seine Tore sauber in den Listen stehen.
   */
  countPlayerGoalsFromMatches(playerName, playerTeam) {
    return this.matches.reduce((summe, match) =>
      summe + this.torschuetzenFuerSpieler(match, playerTeam, playerName)
        .filter((t) => t.player === playerName)
        .reduce((s, t) => s + t.count, 0), 0);
  }

  /**
   * Torschuetzenliste eines Spiels fuer ein Team, robust gelesen.
   *
   * Sie kommt je nach Herkunft als Array oder als JSON-Text, und die
   * Eintraege sind mal Objekte, mal blosse Namen.
   */
  torschuetzen(match, team) {
    const roh = team === 'AEK' ? match.goalslista : match.goalslistb;
    if (!roh) return [];
    let liste = roh;
    if (typeof roh === 'string') {
      try { liste = JSON.parse(roh); } catch { return []; }
    }
    if (!Array.isArray(liste)) return [];
    return liste.map((t) => (typeof t === 'string'
      ? { player: t, count: 1 }
      : { player: t.player, count: Number(t.count) || 1 }));
  }

  /**
   * Die Torschuetzenliste, in der ein bestimmter SPIELER stehen kann.
   *
   * Ein Spiel fuehrt zwei Listen, eine je Team. Wer bei "Ehemalige" steht,
   * hat seine Tore aber unter AEK oder Real erzielt — sein Spielereintrag
   * wurde nur spaeter umgehaengt. Fuer den muss man in beiden Listen suchen.
   *
   * Ohne diese Unterscheidung galt `team === 'AEK' ? liste_a : liste_b`, und
   * jeder Ehemalige landete in Reals Liste: "Trifft in 0 Spielen", dazu die
   * vollen Tore als "ohne Spiel". Im Statusbericht fielen dadurch Benzema und
   * Ronaldo in FC26 mit 60 Toren "ohne Zuordnung" auf — in einer Saison, in
   * der ausnahmslos jedes Spiel seine Schuetzen hat.
   */
  torschuetzenFuerSpieler(match, team, playerName = null) {
    // In BEIDEN Listen suchen, sobald ein Name da ist.
    //
    // Der naheliegende Weg waere, den Wechsel-Verlauf zu fragen, bei wem er am
    // Spieltag stand — den gibt es ja jetzt. Das ist aber der falsche Zeuge:
    // in welcher der beiden Listen ein Tor steht, IST bereits die Antwort auf
    // "fuer wen". Widersprechen sich beide, gewinnt die Liste; sonst wuerde
    // ein vergessener Wechsel-Eintrag Tore verschwinden lassen, die sauber
    // erfasst sind. Ein Test mit widerspruechlichen Daten hat genau das
    // gezeigt: 5 Tore fielen still weg.
    //
    // Die heutige Zugehoerigkeit ist als Zeuge noch schlechter — sie aendert
    // sich beim Wechsel rueckwirkend fuer die ganze Vergangenheit. Wer von
    // Alexander zu Philip geht, hat danach team === 'Real', und alles, was er
    // vorher fuer Alexander geschossen hat, stuende in einer Liste, in der
    // nicht mehr gesucht wird. Daher die "60 Tore ohne Zuordnung" im
    // Statusbericht.
    //
    // Zu viel findet man dabei nicht: ein Name steht je Spiel nur in der Liste
    // der Seite, fuer die er getroffen hat.
    if (playerName) {
      return [...this.torschuetzen(match, 'AEK'), ...this.torschuetzen(match, 'Real')];
    }
    if (team === 'AEK' || team === 'Real') return this.torschuetzen(match, team);
    return [...this.torschuetzen(match, 'AEK'), ...this.torschuetzen(match, 'Real')];
  }

  /**
   * In wie vielen Spielen hat der Spieler getroffen?
   *
   * Hier stand `countPlayerMatches`, das die EINSAETZE zaehlen sollte. Die
   * werden aber nirgends erfasst — ein Spiel speichert Torschuetzen, Karten
   * und den Spieler des Spiels, keine Aufstellung. Die Funktion fiel deshalb
   * auf `teamMatches` zurueck, also auf alle Spiele des Teams; und weil jedes
   * Spiel AEK gegen Real ist, war das fuer JEDEN Spieler dieselbe Zahl.
   *
   * Alles, was darauf aufbaute, war damit wertlos: "Tore je Spiel" teilte
   * jeden Spieler durch dieselbe Konstante, eine Rangfolge danach war also
   * identisch zur Rangfolge nach Toren — nur mit einer kleineren Zahl. Und
   * die Spalte "Spiele" behauptete eine Zahl, die niemand erhoben hat.
   *
   * Diese Zahl hier ist belegt: sie zaehlt nur, was in den Torschuetzenlisten
   * steht.
   */
  countMatchesWithGoal(playerName, playerTeam) {
    if (!playerName || !playerTeam) return 0;
    return this.matches.filter((match) =>
      this.torschuetzenFuerSpieler(match, playerTeam, playerName).some((t) => t.player === playerName)
    ).length;
  }

  /**
   * Wie viele Spiele mit Toren haben ueberhaupt eine Torschuetzenliste?
   *
   * Der Statusbericht (db/22) hat gezeigt, dass das laengst nicht alle sind:
   * bei 289 erfassten Spielen fehlten in 135 die Schuetzen. Alles, was aus
   * den Listen kommt — "Trifft in", "Bestes Spiel", "Tore je Trefferspiel" —
   * zaehlt also nur den erfassten Teil. Das gehoert danebengeschrieben,
   * sonst wirken die Zahlen wie ein Fehler.
   */
  torschuetzenDeckung() {
    const mitToren = this.matches.filter(
      (m) => (m.goalsa || 0) + (m.goalsb || 0) > 0);
    const mitListe = mitToren.filter((m) =>
      this.torschuetzen(m, m.teama).length > 0 || this.torschuetzen(m, m.teamb).length > 0);
    return {
      mitToren: mitToren.length,
      mitListe: mitListe.length,
      ohneListe: mitToren.length - mitListe.length,
      anteil: mitToren.length ? mitListe.length / mitToren.length : 1,
    };
  }

  /** Die meisten Tore in einem einzelnen Spiel. */
  bestesEinzelspiel(playerName, playerTeam) {
    if (!playerName || !playerTeam) return 0;
    let best = 0;
    for (const match of this.matches) {
      const tore = this.torschuetzenFuerSpieler(match, playerTeam, playerName)
        .filter((t) => t.player === playerName)
        .reduce((s, t) => s + t.count, 0);
      if (tore > best) best = tore;
    }
    return best;
  }

  calculateDisciplinaryScore(bans) {
    let score = 0;
    bans.forEach(ban => {
      switch (ban.type) {
        case 'Gelb-Rote Karte': score += 3; break;
        case 'Rote Karte': score += 5; break;
        case 'Verletzung': score += 1; break;
        default: score += 1;
      }
    });
    return score;
  }

  // Add analytics capability
  calculateMatchAnalytics() {
    if (this.matches.length < 3) {
      return {
        prediction: "Ungenügend Daten",
        confidence: 0,
        reasoning: "Mindestens 3 Spiele benötigt für Vorhersage"
      };
    }

    const recentMatches = this.matches.slice(-5); // Last 5 matches
    let aekFormScore = 0;
    let realFormScore = 0;

    recentMatches.forEach((match, index) => {
      const weight = (index + 1) / recentMatches.length; // More recent = higher weight
      const aekGoals = match.goalsa || 0;
      const realGoals = match.goalsb || 0;

      if (aekGoals > realGoals) {
        aekFormScore += 3 * weight;
      } else if (realGoals > aekGoals) {
        realFormScore += 3 * weight;
      } else {
        aekFormScore += 1 * weight;
        realFormScore += 1 * weight;
      }

      // Factor in goal difference
      aekFormScore += (aekGoals - realGoals) * 0.1 * weight;
      realFormScore += (realGoals - aekGoals) * 0.1 * weight;
    });

    // Calculate average goals
    const aekAvgGoals = this.matches.reduce((sum, m) => sum + (m.goalsa || 0), 0) / this.matches.length;
    const realAvgGoals = this.matches.reduce((sum, m) => sum + (m.goalsb || 0), 0) / this.matches.length;

    // Factor in current bans (negative impact)
    const activeBans = this.bans.filter(ban => ban.status === 'active' || !ban.status);
    const aekBans = activeBans.filter(ban => ban.team === 'AEK').length;
    const realBans = activeBans.filter(ban => ban.team === 'Real').length;

    aekFormScore -= aekBans * 0.5;
    realFormScore -= realBans * 0.5;

    const totalScore = aekFormScore + realFormScore;
    const aekWinProbability = Math.max(0.1, Math.min(0.9, aekFormScore / totalScore));
    const realWinProbability = Math.max(0.1, Math.min(0.9, realFormScore / totalScore));

    let prediction, confidence;
    if (aekWinProbability > realWinProbability) {
      prediction = `${getTeamDisplay('AEK')} Sieg`;
      confidence = Math.round(aekWinProbability * 100);
    } else {
      prediction = `${getTeamDisplay('Real')} Sieg`;
      confidence = Math.round(realWinProbability * 100);
    }

    const predictedScore = `${Math.round(aekAvgGoals)}:${Math.round(realAvgGoals)}`;

    return {
      prediction,
      confidence,
      predictedScore,
      aekWinProbability: Math.round(aekWinProbability * 100),
      realWinProbability: Math.round(realWinProbability * 100),
      reasoning: this.generateAnalyticsReasoning(aekFormScore, realFormScore, aekBans, realBans)
    };
  }

  generateAnalyticsReasoning(aekForm, realForm, aekBans, realBans) {
    const reasons = [];
    
    if (aekForm > realForm) {
      reasons.push(`${getTeamDisplay('AEK')} zeigt bessere Form in den letzten Spielen`);
    } else if (realForm > aekForm) {
      reasons.push(`${getTeamDisplay('Real')} zeigt bessere Form in den letzten Spielen`);
    }

    if (aekBans > realBans) {
      reasons.push(`${getTeamDisplay('AEK')} hat mehr gesperrte Spieler (${aekBans} vs ${realBans})`);
    } else if (realBans > aekBans) {
      reasons.push(`${getTeamDisplay('Real')} hat mehr gesperrte Spieler (${realBans} vs ${aekBans})`);
    }

    return reasons.join('. ') || "Ausgeglichene Teams";
  }

  getMatchStatsAnalytics() {
    const totalMatches = this.matches.length;
    if (totalMatches === 0) return null;

    const aekWins = this.matches.filter(m => (m.goalsa || 0) > (m.goalsb || 0)).length;
    const realWins = this.matches.filter(m => (m.goalsb || 0) > (m.goalsa || 0)).length;
    const draws = this.matches.filter(m => (m.goalsa || 0) === (m.goalsb || 0)).length;

    const totalGoals = this.matches.reduce((sum, m) => sum + (m.goalsa || 0) + (m.goalsb || 0), 0);
    const avgGoalsPerMatch = (totalGoals / totalMatches).toFixed(2);

    const lastMatch = this.matches[this.matches.length - 1];
    const lastMatchResult = lastMatch ? 
        `${lastMatch.goalsa || 0}:${lastMatch.goalsb || 0} (${lastMatch.date})` : 
        'Keine Spiele';

    return {
      totalMatches,
      aekWins,
      realWins,
      draws,
      avgGoalsPerMatch,
      lastMatchResult,
      aekWinPercentage: Math.round((aekWins / totalMatches) * 100),
      realWinPercentage: Math.round((realWins / totalMatches) * 100),
      drawPercentage: Math.round((draws / totalMatches) * 100)
    };
  }

  calculateAdvancedStats() {
    const totalMatches = this.matches.length;
    const totalGoals = this.matches.reduce((sum, m) => sum + (m.goalsa || 0) + (m.goalsb || 0), 0);
    
    // Goal-related statistics
    const aekTotalGoals = this.matches.reduce((sum, m) => sum + (m.goalsa || 0), 0);
    const realTotalGoals = this.matches.reduce((sum, m) => sum + (m.goalsb || 0), 0);
    const highScoringGames = this.matches.filter(m => (m.goalsa || 0) + (m.goalsb || 0) >= 5).length;
    
    // Win margins and streaks
    const winMargins = this.matches.map(m => Math.abs((m.goalsa || 0) - (m.goalsb || 0))).filter(diff => diff > 0);
    const biggestWinMargin = winMargins.length > 0 ? Math.max(...winMargins) : 0;
    
    // Calculate current winning/losing streaks
    const recentMatches = [...this.matches].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);
    let currentStreak = { type: 'none', count: 0, team: '' };
    
    if (recentMatches.length > 0) {
      const lastMatch = recentMatches[0];
      const aekGoals = lastMatch.goalsa || 0;
      const realGoals = lastMatch.goalsb || 0;
      
      if (aekGoals > realGoals) {
        currentStreak.type = 'win';
        currentStreak.team = 'AEK';
      } else if (realGoals > aekGoals) {
        currentStreak.type = 'win';
        currentStreak.team = 'Real';
      }
      
      // Count streak length
      for (const match of recentMatches) {
        const aekG = match.goalsa || 0;
        const realG = match.goalsb || 0;
        
        if (currentStreak.type === 'win' && currentStreak.team === 'AEK' && aekG > realG) {
          currentStreak.count++;
        } else if (currentStreak.type === 'win' && currentStreak.team === 'Real' && realG > aekG) {
          currentStreak.count++;
        } else {
          break;
        }
      }
    }
    
    // Goal time analysis (if available in match data) - placeholder for future enhancement
    // const goalsByHalf = {
    //   firstHalf: 0,
    //   secondHalf: 0
    // };
    
    // Enhanced scoring patterns
    const scoringPatterns = {
      bothTeamsScore: this.matches.filter(m => (m.goalsa || 0) > 0 && (m.goalsb || 0) > 0).length,
      oneNilWins: this.matches.filter(m => 
        ((m.goalsa === 1 && m.goalsb === 0) || (m.goalsa === 0 && m.goalsb === 1))
      ).length,
      highScoringWins: this.matches.filter(m => 
        Math.max(m.goalsa || 0, m.goalsb || 0) >= 4
      ).length
    };
    
    // Home/Away analysis (if team data indicates home/away)
    const homeAwayStats = {
      aekHome: this.matches.filter(m => m.teama === 'AEK').length,
      aekAway: this.matches.filter(m => m.teamb === 'AEK').length,
      aekHomeWins: this.matches.filter(m => m.teama === 'AEK' && (m.goalsa || 0) > (m.goalsb || 0)).length,
      aekAwayWins: this.matches.filter(m => m.teamb === 'AEK' && (m.goalsb || 0) > (m.goalsa || 0)).length
    };
    
    // Torreichstes Spiel — wurde in der Anzeige zweimal abgefragt, aber nie
    // berechnet und stand deshalb als leere Stelle da.
    const highestScoringMatch = this.matches.reduce(
      (max, m) => Math.max(max, (m.goalsa || 0) + (m.goalsb || 0)), 0);

    // Der frühere "topScorer" las match.goalscorers — ein Feld, das es in
    // dieser Datenbank nicht gibt (Torschützen liegen als JSON in goalslista
    // und goalslistb). Er lieferte deshalb immer "N/A (0)", direkt neben der
    // funktionierenden Torschützenliste. Ersatzlos raus: getPlayerStats()
    // beantwortet dieselbe Frage korrekt.

    return {
      // Basic stats
      avgGoalsPerMatch: totalMatches > 0 ? (totalGoals / totalMatches).toFixed(2) : '0.00',
      totalMatches,
      totalGoals,
      aekTotalGoals,
      realTotalGoals,
      
      // Enhanced stats
      highScoringGames,
      biggestWinMargin,
      currentStreak,
      
      // Clean sheets and defensive stats
      cleanSheets: {
        aek: this.matches.filter(m => m.goalsb === 0).length,
        real: this.matches.filter(m => m.goalsa === 0).length
      },
      
      // Scoring patterns
      scoringPatterns,
      
      // Home/Away performance
      homeAwayStats,
      
      highestScoringMatch,

      // Goal efficiency
      goalEfficiency: {
        aekAvg: totalMatches > 0 ? (aekTotalGoals / totalMatches).toFixed(2) : '0.00',
        realAvg: totalMatches > 0 ? (realTotalGoals / totalMatches).toFixed(2) : '0.00'
      },
      
      // Match competitiveness
      competitiveness: {
        closeGames: this.matches.filter(m => Math.abs((m.goalsa || 0) - (m.goalsb || 0)) <= 1).length,
        blowouts: this.matches.filter(m => Math.abs((m.goalsa || 0) - (m.goalsb || 0)) >= 3).length
      }
    };
  }

  calculatePerformanceTrends() {
    const monthlyStats = {};
    
    this.matches.forEach(match => {
      const date = new Date(match.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!monthlyStats[monthKey]) {
        monthlyStats[monthKey] = {
          month: monthKey,
          aekWins: 0,
          realWins: 0,
          totalGoals: 0,
          matchCount: 0
        };
      }
      
      const aekGoals = match.goalsa || 0;
      const realGoals = match.goalsb || 0;
      
      monthlyStats[monthKey].totalGoals += aekGoals + realGoals;
      monthlyStats[monthKey].matchCount++;
      
      if (aekGoals > realGoals) monthlyStats[monthKey].aekWins++;
      else if (realGoals > aekGoals) monthlyStats[monthKey].realWins++;
    });

    return monthlyStats;
  }

  // Head-to-head statistics with biggest wins for each team
  calculateHeadToHead() {
    const h2h = {
      totalMatches: this.matches.length,
      aekWins: 0,
      realWins: 0,
      aekGoals: 0,
      realGoals: 0,
      biggestAekWin: { diff: 0, score: '', date: '', opponent: getTeamDisplay('Real') },
      biggestRealWin: { diff: 0, score: '', date: '', opponent: getTeamDisplay('AEK') }
    };

    this.matches.forEach(match => {
      const aekGoals = match.goalsa || 0;
      const realGoals = match.goalsb || 0;
      const diff = Math.abs(aekGoals - realGoals);

      h2h.aekGoals += aekGoals;
      h2h.realGoals += realGoals;

      if (aekGoals > realGoals) {
        h2h.aekWins++;
        if (diff > h2h.biggestAekWin.diff) {
          h2h.biggestAekWin = {
            diff,
            score: `${aekGoals}:${realGoals}`,
            date: match.date || '',
            opponent: getTeamDisplay('Real')
          };
        }
      } else if (realGoals > aekGoals) {
        h2h.realWins++;
        if (diff > h2h.biggestRealWin.diff) {
          h2h.biggestRealWin = {
            diff,
            score: `${realGoals}:${aekGoals}`,
            date: match.date || '',
            opponent: getTeamDisplay('AEK')
          };
        }
      }
    });

    return h2h;
  }
}
