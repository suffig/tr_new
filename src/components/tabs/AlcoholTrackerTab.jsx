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

import { glasVon, hoechstwert, promille, trinkbeginn } from '../../utils/promille';
import { ladeGlas } from '../../utils/glas';
import { schnapsZiel, trageGetraenkEin } from '../abendEintrag';
import { meldeEingetragen } from '../rueckgaengig';
import PromilleVerlauf from './abend/promille/PromilleVerlauf';
import { ladeManager } from '../../utils/manager';
import Ansichtswechsel from '../Ansichtswechsel';
import Wischzeile, { Wischhinweis } from '../Wischzeile';
import HorizontalNavigation from '../HorizontalNavigation';
import { SEITEN, TRINKER } from './abend/promille/gemeinsam';
import Glaswahl from './abend/promille/Glaswahl';
import Getraenkeliste from './abend/promille/Getraenkeliste';
import Trinkerkarten from './abend/promille/Trinkerkarten';
import Schnapsziel from './abend/promille/Schnapsziel';
import Sternestand from './abend/promille/Sternestand';
import Blackjack from './abend/promille/Blackjack';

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

  // Schnaps-Counter state
  const [schnapsShotsData, setSchnapsShotsData] = useState({
    target: schnapsZiel(),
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

    // Sterne-Zaehler laden (gemeinsame Quelle: utils/sterneCounter)
    // Reihenfolge zaehlt: erst den alten localStorage-Bestand als Ereignisse
    // uebernehmen, DANN mit der Datenbank abgleichen. Die Anzeige selbst zieht
    // ueber useAbendProtokoll nach.
    altenSterneStandUebernehmen();
    synchronisiere();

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
  // Solange dieser Bereich offen ist, regelmaessig nachsehen, was das andere
  // Handy eingetragen hat. Meist ist die Live-Verbindung schneller; fehlt sie,
  // laufen die Zaehler trotzdem hoechstens 15 Sekunden auseinander.
  useEffect(() => {
    const takt = setInterval(() => { if (document.visibilityState === 'visible') synchronisiere(); }, 15000);
    return () => clearInterval(takt);
  }, []);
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

  const addBeer = (person) => trageGetraenkEin([person], 'bier');
  const addBeerToBoth = () => trageGetraenkEin(['alexander', 'philip'], 'bier');
  const addShot = (person, alcoholPercent) => trageGetraenkEin([person], alcoholPercent === 40 ? 'shot40' : 'shot20');
  const [glas, setGlas] = useState(ladeGlas);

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

  // ─── Schnaps-Counter ──────────────────────────────────────────────────────
  // Wer trinkt, ist ein Ereignis und liegt in der Datenbank. Das ZIEL ist eine
  // Einstellung und bleibt geraetelokal — es beschreibt den Abend, nicht was
  // passiert ist.
  // Das Ziel begrenzt nichts: wer darueber hinaus trinkt, traegt es auch ein.
  const addSchnapShot = (person) => trageGetraenkEin([person === 'alex' ? 'alexander' : 'philip'], 'schnaps');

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
    const { gained, ereignis } = addSterneEintrag({ person, stars });
    meldeEingetragen(`+${dezKurz(gained)} ★ für ${managers[person === 'alex' ? 'aek' : 'real'].name}`, () => { entferneAbend(ereignis); });
  };

  // Ein Eintrag weg, mit Rückgängig statt Rückfrage.
  const loescheEintrag = ({ _ereignis: e }, text) => {
    if (!e) return;
    entferneAbend(e);
    meldeEingetragen(text, () => erfasseAbend(e));
  };

  const undoLastSterne = () => removeSterneEintrag(sterneData.history[sterneData.history.length - 1]);

  // ─────────────────────────────────────────────────────────────────────────

  const addSchnapShotToBoth = () => trageGetraenkEin(['alexander', 'philip'], 'schnaps');
  // ─────────────────────────────────────────────────────────────────────────

  // Kennzahlen des Abends. Standen vorher als vier fest verdrahtete Ausdruecke
  // im JSX, jeder mit derselben Summe aus vier Feldern.
  const gesamtBiere = beerConsumption.alexander + beerConsumption.philip;
  const gesamtShots =
    shotConsumption.alexander.shots20 + shotConsumption.alexander.shots40 +
    shotConsumption.philip.shots20 + shotConsumption.philip.shots40;
  const pegel = Object.fromEntries(TRINKER.map((t) => [t.key, promille(offene, t.key, managers[t.team].weight, jetzt)]));
  const spitze = Math.max(...TRINKER.map((t) => hoechstwert(offene, t.key, managers[t.team].weight)));
  const gesamtSchnaps = schnapsShotsData.alex + schnapsShotsData.philip;
  const liter = offene.filter((e) => e.art === 'bier').reduce((l, e) => l + glasVon(e).ml / 1000, 0);
  const anzahlen = [[gesamtBiere, 'Bier', 'Biere'], [gesamtShots, 'Shot', 'Shots'], [gesamtSchnaps, 'Schnaps', 'Schnäpse']]
    .filter(([n]) => n > 0).map(([n, eins, viele]) => `${n} ${n === 1 ? eins : viele}`).join(' · ');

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

      <Ansichtswechsel wert={activeSection}>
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
                {anzahlen || 'Der erste Eintrag startet die Uhr'}
              </div>
            </div>
            <button onClick={addBeerToBoth} className="btn-secondary px-3 flex-shrink-0"
                    title="Beiden ein Bier">
              <Icon name="beer" size={16} strokeWidth={2.2} className="mr-1" />+2
            </button>
            <button
              onClick={() => { if (window.confirm('Alle Biere und Shots des Abends zurücknehmen? Der Schnaps-Zähler bleibt.')) resetConsumption(); }}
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
            schnaps={{ alexander: schnapsShotsData.alex, philip: schnapsShotsData.philip }} glas={glas} addBeer={addBeer} addShot={addShot} />

          {/* Zusammen — die vier Zahlen, die nur fuer den Abend als Ganzes
              gelten. Alles Personenbezogene steht oben. */}
          <div className="modern-card mt-3 p-4">
            <div className="text-footnote font-semibold text-text-muted mb-2.5">Zusammen</div>
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Biere', gesamtBiere],
                ['Liter Bier', dezKurz(liter, 2)],
                ['Kurze', gesamtShots + gesamtSchnaps],
                ['Höchstwert', dez(spitze, 2) + ' ‰'],
              ].map(([label, wert]) => (
                <div key={label} className="text-center">
                  <div className="stat-display text-[0.9375rem] num-tabular text-text-primary truncate">{wert}</div>
                  <div className="text-caption2 text-text-tertiary">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <PromilleVerlauf ereignisse={offene} managers={managers} jetzt={jetzt} />
          <Getraenkeliste ereignisse={offene} managers={managers} />
          <Glaswahl glas={glas} onGlas={setGlas} />

          <p className="mt-3 px-1 text-caption1 text-text-tertiary">
            Grobe Schätzung nach Widmark, kein Maß fürs Autofahren.
          </p>

          {showHints && (
            <div className="modern-card mt-3 p-4">
              <div className="text-footnote font-semibold text-text-muted mb-2">Wie gerechnet wird</div>
              <ul className="text-caption1 text-text-secondary space-y-1">
                <li>BAK nach der Widmark-Formel, Abbau 0,15 ‰ je Stunde</li>
                <li>Bier, Shots und Schnaps-Zähler, jedes mit seinem Glas; ohne Angabe 0,5 l mit 5 % und 2 cl mit 40 %</li>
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
                      <Wischzeile key={entry._ereignis?.id || entry.timestamp} className="rounded-lg"
                                  links={{ text: 'Löschen', icon: 'trash', tun: () => loescheEintrag(entry, `Schnaps von ${managers[s.team].name} gelöscht`) }}>
                      <div className={`flex items-center justify-between px-3 py-2 rounded-lg ${s.panel}`}>
                        <span className="flex items-center gap-2 min-w-0">
                          <TeamLogo team={s.team} size="xs" />
                          <span className={`font-medium text-footnote truncate ${s.text}`}>{managers[s.team].name}</span>
                        </span>
                        <span className="text-caption1 text-text-tertiary num-tabular">{uhrzeit(entry.timestamp)}</span>
                      </div>
                      </Wischzeile>
                    );
                  })}
                </div>
                <Wischhinweis>Nach links wischen löscht einen Eintrag.</Wischhinweis>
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
                    const loesche = () => loescheEintrag(entry, `${g} ★ von ${wer} gelöscht`);
                    return (
                      <Wischzeile key={entry._ereignis?.id || entry.timestamp} className="rounded-lg"
                                  links={{ text: 'Löschen', icon: 'trash', tun: loesche }}>
                      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${s.panel}`}>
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
                          onClick={loesche}
                          aria-label={`Eintrag von ${wer} löschen`}
                          className="btn-compact w-8 h-8 rounded-full bg-bg-elevated text-system-red flex items-center justify-center flex-shrink-0"
                        >
                          <Icon name="trash" size={14} strokeWidth={2.2} />
                        </button>
                      </div>
                      </Wischzeile>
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

      {activeSection === 'blackjack' && <Blackjack managers={managers} protokollStand={protokollStand} />}
      </Ansichtswechsel>
    </div>
  );
}
