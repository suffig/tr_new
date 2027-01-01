import HallOfFame from './duell/HallOfFame';
import Ansichtswechsel from '../Ansichtswechsel';
import SaisonVergleich from './duell/SaisonVergleich';
import { useState, useEffect, useMemo } from 'react';
import { useSupabaseQuery } from '../../hooks/useSupabase';
import { useAktuelleSaison } from '../../hooks/useAktuelleSaison';
import LoadingSpinner from '../LoadingSpinner';
import Ansichtszeile from '../Ansichtszeile';
import Auswahlpille from '../Auswahlpille';
import { ladeWechsel } from '../../utils/spielerWechsel';
import MatchDayOverview from '../MatchDayOverview';
import Aufklappbar from './stats/Aufklappbar';
import InsightsView from './InsightsView';
import HistorieView from './HistorieView';
import { chronoAsc } from '../../utils/matchChronology';
import { heuteLokal } from '../../utils/datum';
import { StatsCalculator } from '../../utils/statsCalculator';
import Vergleich from './stats/Vergleich';
import Uebersicht from './stats/Uebersicht';
import Spieler from './stats/Spieler';
import Teams from './stats/Teams';
import Trends from './stats/Trends';
import Ranglisten from './stats/Ranglisten';
import ToreUeberZeit from './stats/ToreUeberZeit';
import PegelErgebnis from './stats/PegelErgebnis';

/**
 * Alte Ansichts-Namen auf die fuenf verbliebenen abbilden.
 * Noetig, weil die zuletzt gewaehlte Ansicht gespeichert wird — ohne die
 * Tabelle staende nach dem Update bei vielen ein Name im Speicher, den es
 * nicht mehr gibt, und die Seite fiele stumm auf die Standardansicht zurueck.
 * Die bisherigen Ansichten sind dabei nicht verschwunden, sondern in die
 * thematisch passende gewandert (siehe renderCurrentView).
 */
const STATS_VIEW_MAP = {
  overview: 'overview',
  dashboard: 'overview',        // war eine zweite, aermere Uebersicht
  teams: 'teams',
  advanced: 'teams',            // Ergebnis-Deutlichkeit gehoert zum Teamvergleich
  players: 'players',
  trends: 'trends',
  visualizations: 'trends',     // Diagramme zum zeitlichen Verlauf
  matchdays: 'trends',          // Spieltage sind auch ein Verlauf
  insights: 'insights',
};

const ZEITRAEUME = [
  { id: 'all', label: 'Alle Spiele' },
  { id: '1week', label: '1 Woche' },
  { id: '1month', label: '1 Monat' },
  { id: '3months', label: '3 Monate' },
  { id: '6months', label: '6 Monate' },
];

export default function StatsTab({ onNavigate, showHints = false }) { // eslint-disable-line no-unused-vars
  const [selectedView, setSelectedView] = useState(() => {
    try { return STATS_VIEW_MAP[localStorage.getItem('fusta_stats_view')] || 'overview'; }
    catch { return 'overview'; }
  });
  const [timePeriod, setTimePeriod] = useState(() => { try { return localStorage.getItem('fusta_stats_period') || 'all'; } catch { return 'all'; } });
  useEffect(() => { try { localStorage.setItem('fusta_stats_view', selectedView); } catch { /* ignore */ } }, [selectedView]);
  useEffect(() => { try { localStorage.setItem('fusta_stats_period', timePeriod); } catch { /* ignore */ } }, [timePeriod]);

  // Spielerliste: erst sechs, auf Tipp alle. Bewusst NICHT im localStorage
  // gemerkt wie Ansicht und Zeitraum — das sind Einstellungen, das hier ist
  // ein Blick auf etwas. Beim naechsten Oeffnen soll wieder die kurze Liste
  // dastehen.
  // `alleSpielerZeigen` und nicht `alleSpieler`: der Name ist in dieser Datei
  // schon die saisonuebergreifende Spielerliste (Zeile 714, fuer Hall of Fame
  // und Saisonvergleich).
  const [alleSpielerZeigen, setAlleSpielerZeigen] = useState(false);

  const aktuelleSaison = useAktuelleSaison();

  // Saison-Umfang: nur die gewaehlte Saison oder alle zusammen. Der Schalter
  // wirkt ueber skipFifaFilter direkt auf die Abfragen — useSupabaseQuery haengt
  // an JSON.stringify(options) und laedt deshalb von selbst neu.
  const [umfang, setUmfang] = useState(() => {
    try { return localStorage.getItem('fusta_stats_umfang') || 'saison'; } catch { return 'saison'; }
  });
  useEffect(() => { try { localStorage.setItem('fusta_stats_umfang', umfang); } catch { /* ignore */ } }, [umfang]);
  const abfrageOptionen = useMemo(
    () => (umfang === 'alle' ? { skipFifaFilter: true } : {}),
    [umfang]
  );

  const { data: matches, loading: matchesLoading } = useSupabaseQuery('matches', '*', abfrageOptionen);
  const { data: players, loading: playersLoading } = useSupabaseQuery('players', '*', abfrageOptionen);
  const { data: sdsData, loading: sdsLoading } = useSupabaseQuery('spieler_des_spiels', '*', abfrageOptionen);
  const { data: bans, loading: bansLoading } = useSupabaseQuery('bans', '*', abfrageOptionen);

  // HALL OF FAME UND SAISON-VERGLEICH BRAUCHEN ALLE SAISONS.
  // Die uebrigen Abfragen oben laufen mit `abfrageOptionen` und damit unter
  // dem Saisonfilter der Seite. Beide Ansichten waehlen ihre Saison aber
  // SELBST — mit gefilterten Daten haetten sie nur eine zur Auswahl, und der
  // Vergleich zweier Saisons waere unmoeglich.
  const { data: alleSpieler } = useSupabaseQuery('players', '*', { skipFifaFilter: true });
  const { data: alleSpiele } = useSupabaseQuery('matches', '*', { skipFifaFilter: true });
  const { data: alleSperren } = useSupabaseQuery('bans', '*', { skipFifaFilter: true });
  const { data: alleSds } = useSupabaseQuery('spieler_des_spiels', '*', { skipFifaFilter: true });

  // Der Wechsel-Verlauf. Er haengt NICHT am Saison-Umfang: um zu wissen, bei
  // wem jemand am Spieltag stand, braucht es die ganze Kette — auch die
  // Wechsel aus einer anderen Saison als der gerade betrachteten.
  const [wechsel, setWechsel] = useState([]);
  useEffect(() => {
    let abgemeldet = false;
    ladeWechsel().then(({ wechsel: w, fehler }) => {
      if (!abgemeldet && !fehler) setWechsel(w || []);
    });
    return () => { abgemeldet = true; };
  }, []);

  // Welche Saisons stecken gerade in den Zahlen? Ohne das steht bei "Alle
  // Saisons" eine Summe ohne Herkunft.
  const enthalteneSaisons = useMemo(() => {
    const s = new Set();
    for (const m of matches || []) s.add(m.fifa_version || 'FC25');
    for (const p of players || []) s.add(p.fifa_version || 'FC25');
    return [...s].sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));
  }, [matches, players]);
  
  const loading = matchesLoading || playersLoading || sdsLoading || bansLoading;

  // Filter matches based on time period
  const getFilteredMatches = () => {
    if (!matches || timePeriod === 'all') return matches || [];
    
    const now = new Date();
    let cutoffDate;
    
    switch (timePeriod) {
      case '1week':
        cutoffDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '1month':
        cutoffDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '3months':
        cutoffDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '6months':
        cutoffDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        break;
      default:
        return matches;
    }
    
    return matches.filter(match => {
      // Tage vergleichen, nicht Uhrzeiten: sonst faellt der Randtag heraus.
      return String(match.date).slice(0, 10) >= heuteLokal(cutoffDate);
    });
  };

  const filteredMatches = getFilteredMatches();

  // Initialize statistics calculator with filtered matches
  const stats = new StatsCalculator(filteredMatches, players, bans, sdsData);
  
  // Calculate all statistics
  const teamRecords = stats.calculateTeamRecords();
  const recentForm = stats.calculateRecentForm(5);
  const playerStats = stats.calculatePlayerStats();
  const advancedStats = stats.calculateAdvancedStats();
  const headToHead = stats.calculateHeadToHead();

  // Basic data calculations using filtered matches
  const totalMatches = filteredMatches?.length || 0;
  const aekPlayers = players?.filter(p => p.team === 'AEK') || [];
  const realPlayers = players?.filter(p => p.team === 'Real') || [];

  // Calculate wins per team 
  const aekWins = teamRecords.aek.wins;
  const realWins = teamRecords.real.wins;


  // Fuenf Ansichten statt neun. Die alten "Dashboard", "Erweitert",
  // "Visualisierungen" und "Spieltage" waren keine eigenen Themen, sondern
  // weitere Karten zu Themen, die es schon gab — sie stehen jetzt dort, wo sie
  // hingehoeren (siehe renderCurrentView und STATS_VIEW_MAP).
  /**
   * ACHT REITER WAREN WIEDER ZU VIELE.
   *
   * Dasselbe Problem, das das Duell hatte, nur ein paar Schritte spaeter:
   * seit Hall of Fame und Saison-Vergleich hierher gezogen sind, passt die
   * Leiste auf keinen Handybildschirm mehr. Also derselbe Aufbau — drei
   * Gruppen oben, die Ansichten darin.
   *
   * Der Schnitt folgt der ZEITSPANNE, denn danach unterscheiden sich diese
   * Auswertungen wirklich:
   *   Aktuell  was der Saisonfilter oben hergibt
   *   Verlauf  wie es sich innerhalb dieses Zeitraums entwickelt
   *   Historie was ueber eine Saison hinausgeht — hier gilt der Filter
   *            bewusst NICHT
   */
  const gruppen = [
    { id: 'aktuell', label: 'Aktuell', iconName: 'chart', views: [
      { id: 'overview', label: 'Übersicht' },
      { id: 'teams', label: 'Teams' },
      { id: 'players', label: 'Spieler' },
    ] },
    { id: 'entwicklung', label: 'Verlauf', iconName: 'trendingUp', views: [
      // NICHT nochmal "Verlauf": der Name stand zweimal untereinander, einmal
      // als Gruppe und einmal als Ansicht darin — die zweite Leiste sah dann
      // aus, als hätte die erste nichts getan. "Kurven" benennt, was dort
      // steht: Entwicklung, Diagramme und Spieltage.
      { id: 'trends', label: 'Kurven' },
      { id: 'insights', label: 'Einblicke' },
    ] },
    { id: 'lang', label: 'Historie', iconName: 'clock', views: [
      // Dasselbe hier: Gruppe "Historie", Ansicht "Historie". HistorieView
      // zeigt die Gesamtbilanz über alle Saisons — "Bilanz" sagt das und
      // unterscheidet sich von der Gruppe.
      { id: 'historie', label: 'Bilanz' },
      { id: 'ruhmeshalle', label: 'Hall of Fame' },
      { id: 'saisonvergleich', label: 'Saisons' },
    ] },
  ];
  if (loading) {
    return <LoadingSpinner message="Lade Statistiken..." />;
  }

  // Calculate longest winning streaks for both teams
  // calculateWinningStreaks ist mit der Karte "Längste Siegesserien"
  // weggefallen — die Serien stehen jetzt in den Einblicken, und dort werden
  // sie eigenstaendig gerechnet (dazu die Serie ohne Gegentor und die
  // ungeschlagene, die es hier nie gab).


  // Current streak: how many consecutive wins the most recent winner is on
  const getCurrentStreak = () => {
    if (!filteredMatches || filteredMatches.length === 0) return { team: null, count: 0 };
    const sorted = [...filteredMatches].sort(chronoAsc);
    let team = null, count = 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const a = sorted[i].goalsa || 0, b = sorted[i].goalsb || 0;
      const winner = a > b ? 'AEK' : (b > a ? 'Real' : null);
      if (winner === null) break;
      if (team === null) { team = winner; count = 1; }
      else if (winner === team) count++;
      else break;
    }
    return { team, count };
  };

  const renderCurrentView = () => {
    switch (selectedView) {
      case 'insights':
        return <InsightsView matches={filteredMatches} players={players} bans={bans} />;
      case 'historie':
        return <HistorieView />;
      case 'ruhmeshalle':
        return <HallOfFame players={alleSpieler} matches={alleSpiele}
                           bans={alleSperren} sds={alleSds} loading={!alleSpieler} />;
      case 'saisonvergleich':
        return <SaisonVergleich matches={alleSpiele} players={alleSpieler}
                                loading={!alleSpieler} />;
      case 'players':
        // Die Spielerstatistiken immer sichtbar, die Ranglisten auf Tipp.
        // Gemessen auf 375px war diese Ansicht 2253px hoch (2,8 Bildschirme);
        // die Ranglisten machten den Großteil aus und sortieren überwiegend
        // um, was in den Statistiken darüber schon steht.
        return (
          <div className="space-y-4">
            <Spieler
              stats={stats} playerStats={playerStats} bans={bans} alleSpielerZeigen={alleSpielerZeigen}
              filteredMatches={filteredMatches} wechsel={wechsel} setAlleSpielerZeigen={setAlleSpielerZeigen} />
            <Aufklappbar titel="Ranglisten" icon="trophy" iconKlasse="text-system-orange"
                         hinweis="Beste Quote, meiste Tore, Treffer je Spiel">
              <Ranglisten playerStats={playerStats} />
            </Aufklappbar>
          </div>
        );
      case 'teams':
        return <Teams
          filteredMatches={filteredMatches} totalMatches={totalMatches} aekWins={aekWins} realWins={realWins}
          advancedStats={advancedStats} aekPlayers={aekPlayers} realPlayers={realPlayers} />;
      case 'trends':
        // Alles Zeitliche an einem Ort: Entwicklung, Diagramme, Spieltage.
        //
        // Die Monatsentwicklung steht offen da, die beiden anderen Blöcke
        // hinter einem Tipp: gemessen auf 375px war die Ansicht 1855px hoch
        // (2,3 Bildschirme), und was unten liegt, findet man nur durch
        // Scrollen. Als Zeile ist es sichtbar, ohne Platz zu kosten.
        return (
          <div className="space-y-4">
            <Trends filteredMatches={filteredMatches} />
            <Aufklappbar titel="Tore über die Zeit" icon="football" iconKlasse="text-system-green"
                         hinweis="Treffer je Monat, beide Seiten">
              <ToreUeberZeit filteredMatches={filteredMatches} />
            </Aufklappbar>
            {/* Kurzer Hinweis: die Zeile hat `truncate`, und
                "Wie viele Spiele an einem Abend, und wie sie ausgingen"
                war auf 375px um 38px zu lang — gemessen, nachdem ich ihn
                selbst eingebaut hatte. */}
            <Aufklappbar titel="Spieltage" icon="calendar" iconKlasse="text-system-blue"
                         hinweis="Kalender in der Farbe des Siegers">
              <MatchDayOverview matches={filteredMatches} />
            </Aufklappbar>
            <Aufklappbar titel="Promille und Ergebnis" icon="beer" iconKlasse="text-system-orange"
                         hinweis="Wer spielt ab welchem Pegel schlechter?">
              <PegelErgebnis matches={filteredMatches} />
            </Aufklappbar>
          </div>
        );
      default:
        return <div className="space-y-6"><Vergleich headToHead={headToHead} getCurrentStreak={getCurrentStreak} recentForm={recentForm} /><Uebersicht
          playerStats={playerStats} filteredMatches={filteredMatches} totalMatches={totalMatches}
          advancedStats={advancedStats} headToHead={headToHead} /></div>;
    }
  };

  return (
    <div className="p-4 pb-24 mobile-safe-bottom">

      <div className="mb-4 space-y-2">
        <Ansichtszeile gruppen={gruppen} view={selectedView} onView={setSelectedView} />

        {/* Worüber gerechnet wird. Die Historie rechnet immer über alle
            Saisons, dort hätten beide Menüs keine Wirkung. */}
        {!gruppen.find((g) => g.id === 'lang').views.some((v) => v.id === selectedView) && (
          <div className="flex gap-2">
            <Auswahlpille name="Saison" icon="trophy" className="flex-1" wert={umfang} onWahl={setUmfang}
                          gesetzt={umfang !== 'saison'}
                          optionen={[{ id: 'saison', label: aktuelleSaison }, { id: 'alle', label: 'Alle Saisons' }]} />
            <Auswahlpille name="Zeitraum" icon="calendar" className="flex-1" wert={timePeriod} onWahl={setTimePeriod}
                          gesetzt={timePeriod !== 'all'} optionen={ZEITRAEUME} />
          </div>
        )}
        {umfang === 'alle' && enthalteneSaisons.length > 1 && (
          <p className="text-caption2 text-text-tertiary">
            Enthält {enthalteneSaisons.join(' · ')}. Altsaisons haben keine
            einzelnen Spiele — dort zählen nur Tore, Sperren und Auszeichnungen mit.
          </p>
        )}
      </div>

      <Ansichtswechsel wert={selectedView} className="form-container">
        {renderCurrentView()}
      </Ansichtswechsel>
    </div>
  );
}