import Icon from '../icons/Icon';
import {
  gutschriftFuer, loadSterne, addSterneEintrag, removeSterneEintrag,
  alleSterneLoeschen, altenSterneStandUebernehmen,
} from '../../utils/sterneCounter';
import SterneVerlauf from './alkohol/SterneVerlauf';
import {
  ladeLokal as ladeAbendLokal, erfasse as erfasseAbend, entferne as entferneAbend,
  bierStand, shotStand, schnapsStand, synchronisiere,
} from '../../utils/abende';
import { nurOffene } from '../../utils/abendAbschluss';
import { useAbendProtokoll } from '../../hooks/useAbendProtokoll';
import { useState, useEffect, useCallback } from 'react';
import { zahl, dez, dezKurz } from '../../utils/zahlen';

import TeamLogo from '../TeamLogo';

import { promille, trinkbeginn } from '../../utils/promille';
import { LEER, beendeRunde, letztesSpiel, neueRunde, nimmZurueck, trageEin } from '../../utils/blackjack';
import PromilleVerlauf from './abend/promille/PromilleVerlauf';
import { ladeManager } from '../../utils/manager';
import Kraefteverhaeltnis from '../Kraefteverhaeltnis';
import HorizontalNavigation from '../HorizontalNavigation';
import { SEITEN, TRINKER, euro, plusEuro } from './abend/promille/gemeinsam';
import Spielfortschritt from './abend/promille/Spielfortschritt';
import Trinkerkarten from './abend/promille/Trinkerkarten';
import Schnapsziel from './abend/promille/Schnapsziel';
import Sternestand from './abend/promille/Sternestand';
import BlackjackGewinn from './abend/promille/BlackjackGewinn';
import BlackjackRunde from './abend/promille/BlackjackRunde';
import BlackjackUebersicht from './abend/promille/BlackjackUebersicht';

/** Kleine Zahl neben dem Reiter — bei null gar nichts. */
const zahlAbzeichen = (n, farbe) => (n > 0
  ? <span className={`text-caption2 num-tabular px-1.5 rounded-full ${farbe}`}>{dezKurz(n)}</span>
  : null);

const uhrzeit = (ts) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export default function AlcoholTrackerTab({ onNavigate, showHints = false }) { // eslint-disable-line no-unused-vars
  // Sub-navigation state
  const [activeSection, setActiveSection] = useState('schnaps');
  
  // Load manager data from localStorage (set via TeamSettingsTab)
  const [managers, setManagers] = useState({
    aek: { name: 'Alexander', age: 30, weight: 110 },
    real: { name: 'Philip', age: 30, weight: 105 }
  });
  
  const [beerConsumption, setBeerConsumption] = useState({
    alexander: 0,
    philip: 0
  });

  const [shotConsumption, setShotConsumption] = useState({
    alexander: { shots20: 0, shots40: 0 },
    philip: { shots20: 0, shots40: 0 }
  });

  // Die offenen Eintraege des Abends; daraus rechnet sich der Promillewert.
  const [offene, setOffene] = useState([]);
  // Der Pegel sinkt auch, wenn niemand tippt.
  const [jetzt, setJetzt] = useState(Date.now);
  useEffect(() => {
    const uhr = setInterval(() => setJetzt(Date.now()), 60000);
    return () => clearInterval(uhr);
  }, []);

  // Load manager data from database
  const loadManagersFromDatabase = useCallback(async () => {
    try {
      const result = await ladeManager();
      
      if (result && result.data && Array.isArray(result.data) && result.data.length >= 2) {
        // Convert database format to component format
        // Assuming id=1 is AEK manager, id=2 is Real manager
        const aekManager = result.data.find(m => m.id === 1) || { name: 'Alexander', gewicht: 110 };
        const realManager = result.data.find(m => m.id === 2) || { name: 'Philip', gewicht: 105 };
        
        
        setManagers({
          aek: { name: aekManager.name, age: aekManager.age || 30, weight: aekManager.gewicht },
          real: { name: realManager.name, age: realManager.age || 30, weight: realManager.gewicht }
        });
      } else {
        // Use defaults if no data
        setManagers({
          aek: { name: 'Alexander', age: 30, weight: 110 },
          real: { name: 'Philip', age: 30, weight: 105 }
        });
      }
    } catch (error) {
      // Expected in demo/offline mode (no DB) — fall back to defaults quietly
      console.warn('Manager-Einstellungen nicht geladen, nutze Defaults:', error?.message || error);
      setManagers({
        aek: { name: 'Alexander', age: 30, weight: 110 },
        real: { name: 'Philip', age: 30, weight: 105 }
      });
    }
  }, []);

  const [bjTracking, setBjTracking] = useState(LEER);

  // Custom amount inputs for each player
  const [customAmounts, setCustomAmounts] = useState({
    alexander: '',
    philip: ''
  });

  // State for collapsible buttons (mobile optimization)
  const [showAdvancedButtons, setShowAdvancedButtons] = useState({
    alexander: false,
    philip: false
  });

  // Schnaps-Counter state
  const [schnapsShotsData, setSchnapsShotsData] = useState({
    target: 18,
    alex: 0,
    philip: 0,
    history: []
  });

  // Schnaps target editing
  const [editingSchnapsTarget, setEditingSchnapsTarget] = useState(false);
  const [schnapsTargetInput, setSchnapsTargetInput] = useState('');

  // Sterne-Counter state
  const [sterneData, setSterneData] = useState({
    philip: 0,
    alex: 0,
    history: []
  });

  // Sterne input state
  const [sterneInput, setSterneInput] = useState({ person: 'philip', stars: 3 });

  // Load saved values on component mount
  useEffect(() => {
    // Load manager settings from database
    loadManagersFromDatabase();

    // Bier, Shots und Schnaps kommen aus dem Ereignis-Log (db/09) und werden
    // daraus abgeleitet — vorher lagen sie als eigene localStorage-Objekte vor,
    // also pro Geraet und ohne Abgleich.
    uebernimmAlteZaehler();

    // Startzeit und Verlauf standen hier eigens; beides steckt in den Eintraegen.
    for (const k of ['drinkingStartTime', 'drinkEvents']) localStorage.removeItem(k);

    // Das Schnaps-ZIEL ist eine Einstellung, kein Ereignis — es bleibt lokal.
    try {
      const ziel = JSON.parse(localStorage.getItem('schnapsZiel') || 'null');
      if (Number.isFinite(ziel)) setSchnapsShotsData((d) => ({ ...d, target: ziel }));
    } catch { /* ignore */ }

    // Sterne-Zaehler laden (gemeinsame Quelle: utils/sterneCounter)
    // Reihenfolge zaehlt: erst den alten localStorage-Bestand als Ereignisse
    // uebernehmen, DANN mit der Datenbank abgleichen. Die Anzeige selbst zieht
    // ueber useAbendProtokoll nach.
    altenSterneStandUebernehmen();
    synchronisiere();

    // Load BJ tracking data from localStorage
    const savedBjTracking = localStorage.getItem('bjTracking');
    if (savedBjTracking) {
      try {
        const parsedData = JSON.parse(savedBjTracking);
        setBjTracking({ ...LEER, ...parsedData });
      } catch (e) {
        console.error('Error loading BJ tracking data:', e);
      }
    }

    // Listen for manager settings changes
    const handleManagerChange = () => {
      // Reload from database when settings change
      loadManagersFromDatabase();
    };

    window.addEventListener('managerSettingsChanged', handleManagerChange);
    return () => {
      window.removeEventListener('managerSettingsChanged', handleManagerChange);
    };
  }, [loadManagersFromDatabase]);

  // Stand IMMER aus dem Ereignis-Log ableiten. Der Tab fuehrt keine eigenen
  // Summen fort; das lag vorher doppelt vor und konnte auseinanderlaufen.
  // Haengt am Protokoll selbst: ein Duell oder die Schnellerfassung bucht,
  // waehrend dieser Bereich offen ist.
  const protokollStand = useAbendProtokoll();
  useEffect(() => {
    // Abgeschlossenes zaehlt nicht mit, steht aber weiter im Rueckblick.
    const log = nurOffene(ladeAbendLokal());
    setOffene(log);
    setJetzt(Date.now());
    setBeerConsumption(bierStand(log));
    setShotConsumption(shotStand(log));
    setSchnapsShotsData((d) => ({ ...d, ...schnapsStand(log) }));
    setSterneData(loadSterne({ ohneAbgeschlossene: true }));
  }, [protokollStand]);

  /**
   * Einmalige Uebernahme der alten Zaehler aus dem localStorage.
   * Laeuft nur, solange die alten Schluessel existieren, und raeumt sie weg.
   */
  const uebernimmAlteZaehler = () => {
    const lies = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
    const bier = lies('beerConsumption');
    const shots = lies('shotConsumption');
    const schnaps = lies('schnapsShotsData');

    for (const p of ['alexander', 'philip']) {
      for (let i = 0; i < (bier?.[p] || 0); i++) erfasseAbend({ person: p, art: 'bier' });
      for (let i = 0; i < (shots?.[p]?.shots20 || 0); i++) erfasseAbend({ person: p, art: 'shot20' });
      for (let i = 0; i < (shots?.[p]?.shots40 || 0); i++) erfasseAbend({ person: p, art: 'shot40' });
    }
    for (const h of (schnaps?.history || [])) {
      erfasseAbend({
        person: h.person === 'alex' ? 'alexander' : 'philip',
        art: 'schnaps',
        datum: (h.timestamp || '').slice(0, 10) || undefined,
      });
    }
    // Das Ziel als Einstellung retten, dann die alten Schluessel entfernen.
    if (Number.isFinite(schnaps?.target)) {
      try { localStorage.setItem('schnapsZiel', String(schnaps.target)); } catch { /* ignore */ }
    }
    for (const k of ['beerConsumption', 'shotConsumption', 'schnapsShotsData']) {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    }
  };

  const addBeer = (person) => {
    erfasseAbend({ person, art: 'bier' });
  };

  const addBeerToBoth = () => {
    erfasseAbend({ person: 'alexander', art: 'bier' });
    erfasseAbend({ person: 'philip', art: 'bier' });
  };

  const addShot = (person, alcoholPercent) => {
    erfasseAbend({ person, art: alcoholPercent === 40 ? 'shot40' : 'shot20' });
  };

  const resetConsumption = () => {
    // Zuruecksetzen heisst jetzt: die Ereignisse zuruecknehmen. Frueher wurde
    // nur der Zaehler auf 0 geschrieben — der Verlauf blieb als Geisterwert
    // liegen und tauchte nach einem Neuladen wieder auf.
    for (const e of nurOffene(ladeAbendLokal())) {
      if (['bier', 'shot20', 'shot40'].includes(e.art)) entferneAbend(e);
    }
  };

  const seit = trinkbeginn(offene);
  const getTimeSinceDrinking = () => {
    const minuten = Math.max(0, Math.floor((jetzt - seit) / 60000));
    return minuten < 60 ? `${minuten} ${minuten === 1 ? 'Minute' : 'Minuten'}` : `${dez(minuten / 60, 1)} Stunden`;
  };

  // New BJ-Tracking functions
  const saveBjTrackingData = (newData) => {
    setBjTracking(newData);
    localStorage.setItem('bjTracking', JSON.stringify(newData));
  };

  const addToPlayerAccount = (player, amount) => saveBjTrackingData(trageEin(bjTracking, player, amount,
    `${player === 'alexander' ? managers.aek.name : managers.real.name}: +${euro(amount)}`));
  const addTieGame = () => saveBjTrackingData(trageEin(bjTracking, null, 0, 'Unentschieden (0 €)'));
  const startNewRound = () => saveBjTrackingData(neueRunde(bjTracking));
  const finishCurrentRound = () => saveBjTrackingData(beendeRunde(bjTracking));
  const undoLastGame = () => saveBjTrackingData(nimmZurueck(bjTracking));
  const resetBjTracking = () => saveBjTrackingData(LEER);

  /** Abrechnen: Ergebnis zeigen und auf Wunsch von vorn beginnen. */
  const endBjSession = () => {
    const d = beendeRunde(bjTracking);
    saveBjTrackingData(d);
    const a = d.alexander.balance, p = d.philip.balance;
    const ergebnis = a === p ? 'Unentschieden' : `${a > p ? managers.aek.name : managers.real.name} gewinnt mit ${euro(Math.abs(a - p))} Vorsprung`;
    if (window.confirm(`${ergebnis}\n\n${managers.aek.name}: ${euro(a)}\n${managers.real.name}: ${euro(p)}\n`
      + `${d.gameCounter} ${d.gameCounter === 1 ? 'Spiel' : 'Spiele'} in ${d.rounds.length} ${d.rounds.length === 1 ? 'Runde' : 'Runden'}\n\n`
      + 'Zähler jetzt auf null setzen?')) resetBjTracking();
  };

  // Handle custom amount input and submission
  const handleCustomAmountChange = (player, value) => {
    setCustomAmounts(prev => ({
      ...prev,
      [player]: value
    }));
  };

  const addCustomAmount = (player) => {
    const amount = zahl(customAmounts[player]);
    if (amount && amount > 0) {
      addToPlayerAccount(player, amount);
      // Clear the input after adding
      setCustomAmounts(prev => ({
        ...prev,
        [player]: ''
      }));
    }
  };

  // Toggle advanced buttons for mobile optimization (requirement 2)
  const toggleAdvancedButtons = (player) => {
    setShowAdvancedButtons(prev => ({
      ...prev,
      [player]: !prev[player]
    }));
  };

  // ─── Schnaps-Counter ──────────────────────────────────────────────────────
  // Wer trinkt, ist ein Ereignis und liegt in der Datenbank. Das ZIEL ist eine
  // Einstellung und bleibt geraetelokal — es beschreibt den Abend, nicht was
  // passiert ist.
  const addSchnapShot = (person) => {
    // Das Ziel begrenzt nichts: wer darueber hinaus trinkt, traegt es auch ein.
    erfasseAbend({ person: person === 'alex' ? 'alexander' : 'philip', art: 'schnaps' });
  };

  /** Den letzten Shot dieser Person zuruecknehmen. */
  const undoShot = (person) => {
    const letzter = [...schnapsShotsData.history].reverse().find((v) => v.person === person);
    if (letzter?._ereignis) entferneAbend(letzter._ereignis);
  };

  const resetSchnapsShotsData = () => {
    for (const v of (schnapsShotsData.history || [])) {
      if (v._ereignis) entferneAbend(v._ereignis);
    }
  };

  const applySchnapsTarget = () => {
    const val = zahl(schnapsTargetInput);
    if (Number.isFinite(val) && val >= 1 && val <= 200) {
      setSchnapsShotsData((d) => ({ ...d, target: val }));
      try { localStorage.setItem('schnapsZiel', String(val)); } catch { /* ignore */ }
    }
    setEditingSchnapsTarget(false);
  };

  // ─── Sterne-Counter ───────────────────────────────────────────────────────
  // Der Tab rechnet hier nichts mehr selbst. Stand und Verlauf leitet
  // utils/sterneCounter aus dem Ereignis-Log ab (Datenbank, db/09) — vorher
  // wurde die Summe hier von Hand fortgeschrieben und lag nur lokal, weshalb
  // Alexander und Philip verschiedene Zahlen sahen.
  const addSterne = () => {
    const { person, stars } = sterneInput;
    addSterneEintrag({ person, stars });
  };

  const undoLastSterne = () => removeSterneEintrag(sterneData.history[sterneData.history.length - 1]);

  // ─────────────────────────────────────────────────────────────────────────

  const addSchnapShotToBoth = () => {
    erfasseAbend({ person: 'alexander', art: 'schnaps' });
    erfasseAbend({ person: 'philip', art: 'schnaps' });
  };
  // ─────────────────────────────────────────────────────────────────────────

  // Kennzahlen des Abends. Standen vorher als vier fest verdrahtete Ausdruecke
  // im JSX, jeder mit derselben Summe aus vier Feldern.
  const gesamtBiere = beerConsumption.alexander + beerConsumption.philip;
  const gesamtShots =
    shotConsumption.alexander.shots20 + shotConsumption.alexander.shots40 +
    shotConsumption.philip.shots20 + shotConsumption.philip.shots40;
  const pegel = Object.fromEntries(TRINKER.map((t) => [t.key, promille(offene, t.key, managers[t.team].weight, jetzt)]));
  const hoechsterBak = Math.max(...Object.values(pegel));

  return (
    <div className="p-4 pb-24 mobile-safe-bottom">

      <HorizontalNavigation
        kompakt
        selectedView={activeSection}
        onViewChange={setActiveSection}
        views={[
          { id: 'alcohol', label: 'Alkohol' },
          { id: 'schnaps', label: 'Schnaps', abzeichen: zahlAbzeichen(schnapsShotsData.alex + schnapsShotsData.philip, 'bg-system-orange/15 text-system-orange') },
          { id: 'sterne', label: 'Sterne', abzeichen: zahlAbzeichen(Math.abs(sterneData.philip - sterneData.alex), 'bg-system-yellow/15 text-system-yellow') },
          { id: 'blackjack', label: 'Blackjack' },
        ]}
      />

      {/* Alcohol Section */}
      {activeSection === 'alcohol' && (
        <>
          {/* Kopfzeile: Trinkzeit und die zwei Aktionen, die den ganzen Abend
              betreffen. Vorher war das eine eigene Karte "Schnell-Aktionen"
              mit zwei grossen Knoepfen — viel Flaeche fuer wenig Inhalt. */}
          <div className="modern-card mb-4 flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-system-orange/12 text-system-orange flex items-center justify-center flex-shrink-0">
              <Icon name="clock" size={20} strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-footnote font-semibold text-text-primary">
                {seit ? 'Seit ' + getTimeSinceDrinking() : 'Noch nichts getrunken'}
              </div>
              <div className="text-caption2 text-text-tertiary">
                {gesamtBiere + gesamtShots > 0
                  ? gesamtBiere + (gesamtBiere === 1 ? ' Bier' : ' Biere') + ' · ' + gesamtShots + (gesamtShots === 1 ? ' Shot' : ' Shots')
                  : 'Der erste Eintrag startet die Uhr'}
              </div>
            </div>
            <button onClick={addBeerToBoth} className="btn-secondary px-3 flex-shrink-0"
                    title="Beiden ein Bier">
              <Icon name="beer" size={16} strokeWidth={2.2} className="mr-1" />+2
            </button>
            <button
              onClick={() => { if (window.confirm('Alle Getränke (Bier und Shots) des Abends zurücknehmen?')) resetConsumption(); }}
              className="w-10 h-10 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
              aria-label="Zurücksetzen" title="Zurücksetzen">
              <Icon name="undo" size={16} strokeWidth={2.2} />
            </button>
          </div>

          {/* Je Person eine Karte. Vorher standen dieselben Zahlen dreimal auf
              der Seite: in der Personenkarte, noch einmal unter
              "Spieler-Vergleich" und die Nuechternzeit ein drittes Mal unter
              "Nuechternzeit-Prognose". Im Vergleich war Philip ausserdem
              gruen statt rot eingefaerbt. */}
          <Trinkerkarten
            pegel={pegel} jetzt={jetzt} beerConsumption={beerConsumption} shotConsumption={shotConsumption} managers={managers}
            addBeer={addBeer} addShot={addShot} />

          {/* Zusammen — die vier Zahlen, die nur fuer den Abend als Ganzes
              gelten. Alles Personenbezogene steht oben. */}
          <div className="modern-card mt-3 p-4">
            <div className="text-footnote font-semibold text-text-muted mb-2.5">Zusammen</div>
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Biere', gesamtBiere],
                ['Liter', dez(gesamtBiere * 0.5, 1)],
                ['Shots', gesamtShots],
                ['Höchster', dez(hoechsterBak, 2) + ' ‰'],
              ].map(([label, wert]) => (
                <div key={label} className="text-center">
                  <div className="stat-display text-[15px] num-tabular text-text-primary truncate">{wert}</div>
                  <div className="text-caption2 text-text-tertiary">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <PromilleVerlauf ereignisse={offene} managers={managers} jetzt={jetzt} />

          <p className="mt-3 px-1 text-caption1 text-text-tertiary">
            Grobe Schätzung nach Widmark, kein Maß fürs Autofahren.
            {schnapsShotsData.alex + schnapsShotsData.philip > 0 && ' Der Schnaps-Zähler ist nicht eingerechnet.'}
          </p>

          {showHints && (
            <div className="modern-card mt-3 p-4">
              <div className="text-footnote font-semibold text-text-muted mb-2">Wie gerechnet wird</div>
              <ul className="text-caption1 text-text-secondary space-y-1">
                <li>BAK nach der Widmark-Formel, Abbau 0,15 ‰ je Stunde</li>
                <li>Bier: 0,5 l mit 5 %, Shot: 2 cl mit 20 % oder 40 %</li>
                <li>Balkenfarbe: grün bis 0,3 ‰, gelb bis 0,5 ‰, orange bis 1,0 ‰, darüber rot</li>
                <li>Gewichte unter Verwaltung</li>
              </ul>
            </div>
          )}
        </>
      )}

      {/* ─── Schnaps ─────────────────────────────────────────────────────── */}
      {activeSection === 'schnaps' && (() => {
        const { target } = schnapsShotsData;
        const total = schnapsShotsData.alex + schnapsShotsData.philip;
        const rest = target - total;
        const skala = Math.max(target, total, 1);

        // EIN BILDSCHIRM. Vorher lagen die Eintrag-Knoepfe unter der grossen
        // Restzahl, zwei Balken und zwei Personenkarten — auf dem iPhone
        // ausserhalb des Bildes, fuer jeden Shot musste man scrollen. Jetzt
        // ist die Personenkarte selbst der Knopf.
        return (
          <>
            <Schnapsziel
              total={total} target={target} rest={rest} editingSchnapsTarget={editingSchnapsTarget}
              schnapsTargetInput={schnapsTargetInput} setSchnapsTargetInput={setSchnapsTargetInput}
              applySchnapsTarget={applySchnapsTarget} setEditingSchnapsTarget={setEditingSchnapsTarget}
              schnapsShotsData={schnapsShotsData} skala={skala} managers={managers} undoShot={undoShot}
              addSchnapShot={addSchnapShot} addSchnapShotToBoth={addSchnapShotToBoth} />

            {total > 0 && (
              <details className="modern-card group">
                <summary className="flex items-center justify-between cursor-pointer list-none">
                  <span className="karten-titel">Verlauf</span>
                  <span className="inline-flex items-center gap-1.5 text-caption1 text-text-tertiary">
                    {total} {total === 1 ? 'Eintrag' : 'Einträge'}
                    <Icon name="chevronDown" size={15} strokeWidth={2.4} className="transition-transform group-open:rotate-180" />
                  </span>
                </summary>
                <div className="space-y-1 max-h-64 overflow-y-auto mt-3">
                  {[...schnapsShotsData.history].reverse().map((entry) => {
                    const s = SEITEN.find((x) => x.key === entry.person);
                    return (
                      <div key={entry._ereignis?.id || entry.timestamp}
                           className={`flex items-center justify-between px-3 py-2 rounded-lg ${s.panel}`}>
                        <span className="flex items-center gap-2 min-w-0">
                          <TeamLogo team={s.team} size="xs" />
                          <span className={`font-medium text-footnote truncate ${s.text}`}>{managers[s.team].name}</span>
                        </span>
                        <span className="text-caption1 text-text-tertiary num-tabular">{uhrzeit(entry.timestamp)}</span>
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={() => {
                    if (window.confirm(`Alle ${total} Schnäpse im Zähler löschen? Das lässt sich nicht zurücknehmen.`)) resetSchnapsShotsData();
                  }}
                  className="btn-compact mt-3 px-3 py-2 rounded-lg text-footnote font-medium text-system-red bg-system-red/10"
                >
                  Zähler löschen
                </button>
              </details>
            )}
          </>
        );
      })()}

      {/* ─── Sterne ──────────────────────────────────────────────────────── */}
      {activeSection === 'sterne' && (() => {
        const abstand = Math.round((sterneData.philip - sterneData.alex) * 10) / 10;
        const fuehrt = abstand > 0 ? SEITEN[1] : abstand < 0 ? SEITEN[0] : null;
        const gewaehlt = SEITEN.find((s) => s.key === sterneInput.person);
        const starOptions = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

        return (
          <>
            <Sternestand
              fuehrt={fuehrt} managers={managers} abstand={abstand} sterneData={sterneData} setSterneInput={setSterneInput}
              sterneInput={sterneInput} starOptions={starOptions} addSterne={addSterne} gewaehlt={gewaehlt} />

            {/* Kurve vor der Liste: erst der Verlauf, dann die Einzeleinträge */}
            <SterneVerlauf
              history={sterneData.history}
              namen={{ alex: managers.aek.name, philip: managers.real.name }}
            />

            {sterneData.history.length > 0 && (
              <div className="modern-card">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="karten-titel">Verlauf</h4>
                  <button onClick={undoLastSterne}
                          className="btn-compact px-2.5 py-1.5 rounded-lg bg-bg-tertiary text-caption1 font-medium text-text-secondary">
                    Letzten zurücknehmen
                  </button>
                </div>
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {[...sterneData.history].reverse().map((entry) => {
                    const s = SEITEN.find((x) => x.key === entry.person);
                    const wer = managers[s.team].name;
                    const g = dezKurz(entry.gained ?? gutschriftFuer(entry.stars));
                    return (
                      <div key={entry._ereignis?.id || entry.timestamp}
                           className={`flex items-center gap-2 px-3 py-2 rounded-lg ${s.panel}`}>
                        <TeamLogo team={s.team} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className={`font-semibold text-footnote truncate ${s.text}`}>{wer}</span>
                            <span className={`text-footnote font-bold num-tabular ${s.text}`}>+{g} ★</span>
                            {entry.stars != null && (
                              <span className="text-caption2 text-text-tertiary whitespace-nowrap">{dezKurz(entry.stars)}★ Team</span>
                            )}
                          </div>
                          {entry.info && <div className="text-caption2 text-text-tertiary truncate">{entry.info}</div>}
                        </div>
                        <span className="text-caption1 text-text-tertiary num-tabular">{uhrzeit(entry.timestamp)}</span>
                        <button
                          onClick={() => { if (window.confirm(`Eintrag löschen? ${wer} verliert ${g} ★.`)) removeSterneEintrag(entry); }}
                          aria-label={`Eintrag von ${wer} löschen`}
                          className="btn-compact w-8 h-8 rounded-full bg-bg-elevated text-system-red flex items-center justify-center flex-shrink-0"
                        >
                          <Icon name="trash" size={14} strokeWidth={2.2} />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={() => { if (window.confirm('Alle Sterne im Zähler löschen? Das lässt sich nicht zurücknehmen.')) alleSterneLoeschen(); }}
                  className="btn-compact mt-3 px-3 py-2 rounded-lg text-footnote font-medium text-system-red bg-system-red/10"
                >
                  Zähler löschen
                </button>
              </div>
            )}
          </>
        );
      })()}

      {/* New BJ-Tracking Section */}
      {activeSection === 'blackjack' && (
        <>
          {/* Ueberschrift und Erklaertext entfernt: "BJ-Tracking System" sagt
              nichts, was die Reiterbeschriftung nicht schon sagt, und darunter
              stand ein Changelog ("Neues Design: Separate Buttons …") — eine
              Notiz darueber, was sich in einer frueheren Fassung geaendert
              hat, bei jedem Aufruf sichtbar. */}

          {/* Game Counter and Account Balances */}
                    {/* Ruhige Karte statt vollflaechiger Farbe.
              Hier lag der Text in derselben Farbe wie die Flaeche darunter —
              gemessener Kontrastabstand 0, die Ueberschrift war unsichtbar.
              Bei Gelb unter Orange waren es 55, ebenfalls zu wenig. Jetzt
              traegt das farbige Icon den Akzent, wie ueberall sonst. */}
          <div className="modern-card mb-6">
            <h4 className="karten-titel mb-4 text-system-purple inline-flex items-center gap-2">
              <Icon name="chart" size={17} strokeWidth={2.2} />Übersicht
            </h4>
            
            {/* Drei Zahlen nebeneinander statt drei Kaesten untereinander. */}
            <div className="grid grid-cols-3 gap-2">
              <div className="panel-blue rounded-xl p-3 text-center min-w-0">
                <div className="text-caption1 font-semibold text-system-blue truncate">{managers.aek.name}</div>
                <div className="stat-display num-tabular text-[17px] text-text-primary mt-1">{plusEuro(bjTracking.alexander.balance)}</div>
              </div>
              <div className="panel-gray rounded-xl p-3 text-center min-w-0">
                <div className="text-caption1 font-semibold text-text-secondary truncate">Spiele</div>
                <div className="stat-display num-tabular text-[17px] text-text-primary mt-1">{bjTracking.gameCounter}</div>
              </div>
              <div className="panel-red rounded-xl p-3 text-center min-w-0">
                <div className="text-caption1 font-semibold text-system-red truncate">{managers.real.name}</div>
                <div className="stat-display num-tabular text-[17px] text-text-primary mt-1">{plusEuro(bjTracking.philip.balance)}</div>
              </div>
            </div>
            {bjTracking.currentRound.active && (
              <div className="mt-3">
                <Spielfortschritt currentGames={bjTracking.currentRound.games.length} maxGames={10} />
              </div>
            )}
          </div>

          {/* Main Action Buttons */}
          <BlackjackGewinn
            managers={managers} addToPlayerAccount={addToPlayerAccount} toggleAdvancedButtons={toggleAdvancedButtons}
            showAdvancedButtons={showAdvancedButtons} customAmounts={customAmounts} handleCustomAmountChange={handleCustomAmountChange}
            addCustomAmount={addCustomAmount} addTieGame={addTieGame} />

          {/* Round Management */}
          <BlackjackRunde
            bjTracking={bjTracking} startNewRound={startNewRound} finishCurrentRound={finishCurrentRound}
            endBjSession={endBjSession} resetBjTracking={resetBjTracking}
            letztes={letztesSpiel(bjTracking)} undoLastGame={undoLastGame} />

          {/* Rounds Display with Tabs */}
          {bjTracking.rounds.length > 0 && (
            <BlackjackUebersicht bjTracking={bjTracking} managers={managers} />
          )}

          {/* Current Round Games Display */}
          {bjTracking.currentRound.active && bjTracking.currentRound.games.length > 0 && (
            <div className="modern-card mb-6">
              <h4 className="karten-titel mb-4 text-system-orange flex items-center gap-2">
                Aktuelle Runde {bjTracking.currentRound.roundNumber} — Spiele
              </h4>
              
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {bjTracking.currentRound.games.map((game) => (
                  <div key={game.id} className="p-3 bg-bg-elevated rounded-lg border border-system-orange/25 flex justify-between items-center">
                    <span className="text-sm font-medium text-system-orange">Spiel {game.gameNumber}</span>
                    <span className="text-sm">{game.description}</span>
                    <span className="text-xs text-system-orange">
                      {new Date(game.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="modern-card">
            <h4 className="karten-titel mb-1">Insgesamt verdient</h4>
            <Kraefteverhaeltnis
              label="Gesamt-Verdienst"
              aek={bjTracking.alexander.totalEarnings} real={bjTracking.philip.totalEarnings}
              anzeige={euro}
              aekName={managers.aek.name} realName={managers.real.name} />
          </div>
        </>
      )}
    </div>
  );
}