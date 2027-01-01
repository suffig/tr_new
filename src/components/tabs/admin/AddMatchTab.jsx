import { useState, useEffect, useRef } from 'react';
import { hattricks, rekordeDesSpiels } from '../../../utils/rekorde';
import { createPortal } from 'react-dom';
import { useSupabaseQuery } from '../../../hooks/useSupabase';
import { deleteMatch } from '../../../services/matchService';
import { meldeEingetragen } from '../../rueckgaengig';
import { MatchBusinessLogic } from '../../../utils/matchBusinessLogic';
import toast from 'react-hot-toast';
import { berechneSpiel } from '../../../utils/spielBuchung';
import { heuteLokal } from '../../../utils/datum';
import { hapticSuccess, hapticError, celebrate, feiere, hapticLight } from '../../../utils/feedback';
import { meldeNeuesSpiel } from '../../../utils/melden';
import { alsAuftrag, stelleAn, wartende } from '../../../utils/warteschlange';
import { aendereEntwuerfe } from '../../../utils/entwuerfe';
import { getTeamDisplay } from '../../../constants/teams';
import Icon from '../../icons/Icon';
import TeamLogo from '../../TeamLogo';
import SchnellKnopf from '../../SchnellKnopf';
import LiveMatchModal from '../../admin/LiveMatchModal';
import FormularSprungleiste from '../../admin/FormularSprungleiste';

import useModal from '../../../hooks/useModal';
const makeEmptyForm = () => ({
  teama: 'AEK',
  teamb: 'Real',
  date: heuteLokal(),
  goalsa: 0,
  goalsb: 0,
  goalslista: [],
  goalslistb: [],
  ownGoalsA: 0,
  ownGoalsB: 0,
  yellowa: 0,
  reda: 0,
  yellowb: 0,
  redb: 0,
  prizeaek: 0,
  prizereal: 0,
  manofthematch: '',
  motmTeamFilter: 'all'
});

/**
 * Spiel eintragen, bearbeiten oder live mitschreiben. Nur die Dialoge, keine
 * eigene Seite: Spieleliste und Verwaltung haengen die Komponente ein und mit
 * `onBeendet` wieder aus.
 *
 * @param {object} props
 * @param {'formular'|'live'|null} [props.startModus] Was sofort aufgeht. `null`
 *   beim Bearbeiten: dann liegt das Spiel in sessionStorage.
 * @param {object|null} [props.entwurf] Entwurf, mit dem das Formular beginnt.
 * @param {() => void} [props.onBeendet] Der Dialog ist zu.
 */
export default function AddMatchTab({ startModus = null, entwurf = null, onBeendet } = {}) {
  const { data: players } = useSupabaseQuery('players', '*');
  const { data: finances } = useSupabaseQuery('finances', '*');
  const { data: recentMatches } = useSupabaseQuery('matches', '*', { order: { column: 'date', ascending: false } });
  const [showModal, setShowModal] = useState(false);
  // Fuer die Sprungleiste: der Scroll-Bereich des Dialogs und sein
  // klebender Kopf. Die Leiste rechnet die Zielposition selbst, weil
  // scrollIntoView den Abschnitt unter den Kopf schieben wuerde.
  const scrollBereichRef = useRef(null);
  const modalKopfRef = useRef(null);
  
  // Escape schliesst, und der Hintergrund scrollt nicht mit.
  // Beides fehlte hier: man scrollte im Formular bis zum Ende, und ab da
  // wanderte die Seite dahinter. Waehrend des Speichern tut Escape nichts —
  // derselbe Grund, aus dem der x-Knopf dann disabled ist.
  //
  // ESCAPE MUSS closeModal() RUFEN, NICHT setShowModal(false).
  // Vorher stand hier setShowModal(false). Das schloss das Fenster, liess
  // aber zwei Dinge aus, die closeModal tut: den Entwurf speichern und
  // onBeendet melden. Ohne die Meldung blieb die Komponente im eingebetteten
  // Fall eingehaengt (eingabe in MatchesTab stand weiter auf 'formular'), und
  // ein spaeterer Klick auf "Live" aenderte nur noch eine Eigenschaft an
  // dieser bestehenden Instanz. Deren startModus ist in einer Ref
  // eingefroren, der Effekt laeuft nicht erneut — Live tat also gar nichts,
  // und zwar genau dann, wenn man vorher das Formular mit Escape geschlossen
  // hatte. Mit der Maus auf das x war alles in Ordnung, was die Suche
  // erschwert hat.
  //
  // closeModal wird erst weiter unten definiert; das ist in Ordnung, weil der
  // Rueckruf erst beim Tastendruck laeuft und useModal ihn in einer Ref haelt.
  useModal(() => { if (!loading) closeModal(); }, showModal);
  const [editingDraftId, setEditingDraftId] = useState(entwurf?.id ?? null);
  const [formData, setFormData] = useState({
    // Teams are now fixed - no longer selectable
    teama: 'AEK',
    teamb: 'Real',
    date: heuteLokal(),
    // Goals are now calculated from player scores
    goalsa: 0,
    goalsb: 0,
    // New structure: array of {player: name, count: number}
    goalslista: [],
    goalslistb: [],
    // Own goals tracking
    ownGoalsA: 0,
    ownGoalsB: 0,
    yellowa: 0,
    reda: 0,
    yellowb: 0,
    redb: 0,
    prizeaek: 0,
    prizereal: 0,
    manofthematch: '',
    motmTeamFilter: 'all' // Add team filter for man of the match
  });
  const [loading, setLoading] = useState(false);

  // Calculate total goals from player scores and own goals
  // Own goals count for the opponent team!
  const calculateTotalGoals = (goalsList, ownGoals, opponentOwnGoals) => {
    const playerGoals = goalsList.reduce((sum, scorer) => sum + scorer.count, 0);
    return playerGoals + opponentOwnGoals; // Add opponent's own goals to this team's score
  };

  // Update form data and recalculate totals
  const updateFormData = (updates) => {
    setFormData(prev => {
      const updated = { ...prev, ...updates };
      
      // Recalculate total goals - own goals count for opponent
      updated.goalsa = calculateTotalGoals(updated.goalslista, updated.ownGoalsA, updated.ownGoalsB);
      updated.goalsb = calculateTotalGoals(updated.goalslistb, updated.ownGoalsB, updated.ownGoalsA);
      
      // Auto-calculate prize money when goals or cards change
      const { prizeaek, prizereal } = MatchBusinessLogic.calculatePrizeMoney(
        updated.goalsa, updated.goalsb, updated.yellowa, updated.reda, updated.yellowb, updated.redb
      );
      
      updated.prizeaek = prizeaek;
      updated.prizereal = prizereal;
      
      return updated;
    });
  };

  const handleInputChange = (field, value) => {
    updateFormData({ [field]: value });
  };

  // Torschuetzenliste in echte Schuetzen und Eigentore zerlegen.
  //
  // Eigentore stehen in derselben Liste wie die Schuetzen, als Pseudo-Name
  // "Eigentore_<Team>". Wer das nicht heraustrennt, zeigt im Formular einen
  // Spieler namens "Eigentore_Real" an, waehrend der Eigentor-Zaehler auf 0
  // steht — genau das tat der Live-Pfad, waehrend der Bearbeiten-Pfad es
  // richtig machte. Deshalb liegt es jetzt an einer Stelle.
  const parseList = (r) => {
    try { return typeof r === 'string' ? (JSON.parse(r) || []) : (Array.isArray(r) ? r : []); }
    catch { return []; }
  };
  const splitScorers = (list) => {
    const scorers = []; let own = 0;
    for (const g of parseList(list)) {
      const isObj = typeof g === 'object' && g !== null;
      const name = isObj ? g.player : g;
      const cnt = isObj ? (g.count || 1) : 1;
      if (String(name).startsWith('Eigentore_')) own += cnt;
      else scorers.push({ player: name, count: cnt });
    }
    return { scorers, own };
  };

  // A draft is worth keeping once any score / scorer / card has been entered
  const hasMeaningfulInput = () => {
    return (
      formData.goalsa > 0 || formData.goalsb > 0 ||
      formData.goalslista.length > 0 || formData.goalslistb.length > 0 ||
      formData.yellowa > 0 || formData.reda > 0 ||
      formData.yellowb > 0 || formData.redb > 0 ||
      !!formData.manofthematch
    );
  };

  // Edit-Modus: gesetzt, wenn ein bestehendes Spiel bearbeitet wird.
  // Speichern läuft dann über submitMatch(editId) → alte Buchung wird komplett
  // zurückgerollt und ersetzt (matchService), fifa_version bleibt erhalten.
  const [editingMatchId, setEditingMatchId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  // Wurde dieses Spiel bereits ohne vollständige Torschützen gespeichert?
  const [lueckeBeimLaden, setLueckeBeimLaden] = useState(false);

  // Übergabe aus MatchesTab („Bearbeiten“ am Spiel): Match liegt in sessionStorage.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('fusta_edit_match');
      if (!raw) return;
      sessionStorage.removeItem('fusta_edit_match');
      const m = JSON.parse(raw);
      const A = splitScorers(m.goalslista), B = splitScorers(m.goalslistb);
      // Liste A enthält Eigentore des Gegners (Real) → zählen als ownGoalsB, umgekehrt für B
      const ownGoalsB = A.own, ownGoalsA = B.own;
      const ausListeA = A.scorers.reduce((s, g) => s + g.count, 0) + ownGoalsB;
      const ausListeB = B.scorers.reduce((s, g) => s + g.count, 0) + ownGoalsA;
      // Das gespeicherte Ergebnis gilt, nicht die Summe der Schützenliste.
      //
      // Vorher wurde der Spielstand ausschließlich aus der Liste gerechnet.
      // Bei den Spielen ohne Torschützen — laut Statusbericht 135 Stück aus
      // FC25 — lud ein gespeichertes 3:2 damit als 0:0: das echte Ergebnis
      // war beim Öffnen weg. Speichern ging auch nicht ("mindestens ein Tor"),
      // und wer einen einzigen Schützen nachtrug, hätte aus dem 3:2 ein 1:0
      // gemacht.
      const goalsa = Math.max(ausListeA, Number(m.goalsa) || 0);
      const goalsb = Math.max(ausListeB, Number(m.goalsb) || 0);
      // Merken, dass dieses Spiel schon mit Lücke gespeichert war. Nur dann
      // ist die fehlende Schützenliste ein Hinweis statt einer Sperre — sonst
      // käme man an die Altlasten nicht mehr heran, um etwa das Datum zu
      // korrigieren. Bei NEUEN Spielen bleibt es bei der Sperre.
      setLueckeBeimLaden(goalsa > ausListeA || goalsb > ausListeB);
      const { prizeaek, prizereal } = MatchBusinessLogic.calculatePrizeMoney(
        goalsa, goalsb, m.yellowa || 0, m.reda || 0, m.yellowb || 0, m.redb || 0
      );
      setEditingDraftId(null);
      setEditingMatchId(m.id);
      setEditingVersion(m.fifa_version || null);
      setFormData({
        ...makeEmptyForm(),
        date: m.date,
        goalslista: A.scorers, goalslistb: B.scorers,
        ownGoalsA, ownGoalsB,
        yellowa: m.yellowa || 0, reda: m.reda || 0,
        yellowb: m.yellowb || 0, redb: m.redb || 0,
        manofthematch: m.manofthematch || '',
        goalsa, goalsb, prizeaek, prizereal,
      });
      setShowModal(true);
    } catch { /* ignore */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [showLive, setShowLive] = useState(startModus === 'live');
  const handleLiveFinish = (live) => {
    setShowLive(false);
    setEditingDraftId(null);
    setEditingMatchId(null);
    // Ein einziger, vollständig berechneter setFormData (kein Update-Batching):
    // Tore = Summe der Torschützen-Counts (inkl. inline Eigentore_-Einträge),
    // Preisgeld direkt mitberechnet — Formular ist sofort speicherbereit.
    const A = splitScorers(live.goalslista), B = splitScorers(live.goalslistb);
    // Liste A enthaelt die Eigentore des GEGNERS — dieselbe Zuordnung wie im
    // Bearbeiten-Pfad, sonst landet ein Eigentor beim falschen Team.
    const ownGoalsB = A.own, ownGoalsA = B.own;
    const goalsa = A.scorers.reduce((s, g) => s + g.count, 0) + ownGoalsB;
    const goalsb = B.scorers.reduce((s, g) => s + g.count, 0) + ownGoalsA;
    const { prizeaek, prizereal } = MatchBusinessLogic.calculatePrizeMoney(
      goalsa, goalsb, live.yellowa, live.reda, live.yellowb, live.redb
    );
    setFormData({
      ...makeEmptyForm(),
      goalslista: A.scorers,
      goalslistb: B.scorers,
      ownGoalsA, ownGoalsB,
      yellowa: live.yellowa, reda: live.reda,
      yellowb: live.yellowb, redb: live.redb,
      goalsa, goalsb, prizeaek, prizereal,
    });
    setShowModal(true);
    toast('Live-Match übernommen — bitte prüfen, Spieler des Spiels wählen und speichern.', { duration: 6000 });
  };

  // Entwurf sofort in den Speicher, nicht ueber einen Effekt: onBeendet haengt
  // uns im selben Zug aus, und der Effekt lief dann nie. Der Entwurf war weg,
  // obwohl "gespeichert" dastand.
  const sichereEntwurf = () => {
    const eintrag = { id: editingDraftId || `draft_${Date.now()}`, savedAt: new Date().toISOString(), formData: { ...formData } };
    aendereEntwuerfe((liste) => [eintrag, ...liste.filter((d) => d.id !== eintrag.id)]);
    toast.success('Als Entwurf gespeichert. Du findest ihn in der Verwaltung.');
  };

  const saveDraft = () => {
    if (!hasMeaningfulInput()) {
      toast.error('Noch nichts zum Speichern – trage zuerst ein Ergebnis ein.');
      return;
    }
    sichereEntwurf();
    setShowModal(false);
    onBeendet?.();
  };

  // Closing the modal (× or "Schließen") keeps the work: if anything was
  // entered, it is silently stored/updated as a draft instead of being lost.
  // Eingebettet gestartet: gleich den gewuenschten Dialog oeffnen, damit
  // niemand erst noch einen Knopf in einer Seite druecken muss, die hier gar
  // nicht gerendert wird.
  //
  // Nur beim Einhaengen, deshalb die leere Abhaengigkeitsliste: ein erneutes
  // Ausfuehren wuerde ein gerade geschlossenes Fenster wieder aufreissen.
  const startRef = useRef(startModus);
  useEffect(() => {
    // 'live' braucht hier nichts: der Anfangswert von showLive deckt es ab
    // (siehe dort). Zweimal zu setzen hiesse zwei Quellen fuer denselben
    // Zustand.
    if (startRef.current !== 'formular') return;
    {
      setFormData({ ...makeEmptyForm(), ...entwurf?.formData });
      setShowModal(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const closeModal = () => {
    // Eine abgebrochene Bearbeitung ist kein Entwurf: aus dem Entwurf geladen
    // wuerde dasselbe Spiel ein zweites Mal eingetragen.
    if (!editingMatchId && hasMeaningfulInput()) {
      sichereEntwurf();
    }
    if (editingMatchId) toast('Bearbeitung abgebrochen, das Spiel bleibt wie es war.');
    setEditingDraftId(null);
    setEditingMatchId(null);
    setShowModal(false);
    onBeendet?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const auftrag = alsAuftrag({
      date: formData.date,
      teama: formData.teama.trim(),
      teamb: formData.teamb.trim(),
      goalsa: formData.goalsa,
      goalsb: formData.goalsb,
      goalslista: formData.goalslista, // [{player, count}, ...]
      goalslistb: formData.goalslistb,
      ownGoalsA: formData.ownGoalsA,
      ownGoalsB: formData.ownGoalsB,
      yellowa: parseInt(formData.yellowa) || 0,
      reda: parseInt(formData.reda) || 0,
      yellowb: parseInt(formData.yellowb) || 0,
      redb: parseInt(formData.redb) || 0,
      manofthematch: formData.manofthematch || null,
      editId: editingMatchId ?? null,
      editVersion: editingMatchId ? editingVersion : null,
    });

    try {
      let result = null;
      // Liegt schon eines in der Warteschlange, muss dieses dahinter: was das
      // Konto hergibt, haengt von der Reihenfolge ab.
      if (wartende().length) {
        stelleAn(auftrag);
        window.dispatchEvent(new Event('online'));
      } else {
        try {
          result = await MatchBusinessLogic.submitMatch(auftrag);
        } catch (e) {
          if (!e.netz) throw e;
          stelleAn(auftrag);
        }
      }

      // Gespeichert oder in der Warteschlange: der Entwurf ist erledigt.
      if (editingDraftId) {
        aendereEntwuerfe((liste) => liste.filter((d) => d.id !== editingDraftId));
        setEditingDraftId(null);
      }

      // Reset form and close modal
      setEditingMatchId(null);
      setFormData(makeEmptyForm());
      setShowModal(false);
      
      if (!result) {
        toast('Das Spiel ist auf diesem Gerät gesichert und wird gesendet, sobald das Netz da ist.', { duration: 7000 });
        onBeendet?.();
        return;
      }

      // Show success message with comprehensive feedback
      const neu = !auftrag.editId;
      if (neu) meldeEingetragen(result.message, () => deleteMatch(result.matchId, result.sperren), { duration: 10000 });
      else toast.success(result.message);
      if (result.warnungen.length) {
        toast.error(`Das Spiel steht, aber nicht alles wurde gebucht. Bitte nicht noch einmal eintragen. ${result.warnungen.join(' · ')}`, { duration: 15000 });
      }
      hapticSuccess();

      // REKORDE MELDEN.
      // recentMatches ist der Stand VOR diesem Spiel — die Abfrage laeuft
      // beim Rendern, das neue Spiel steht also noch nicht darin. Genau das
      // braucht die Pruefung: sonst vergliche das Spiel gegen sich selbst.
      // Nur beim NEUEN Eintrag, nicht beim Bearbeiten: eine Korrektur an
      // einem alten Spiel ist kein Ereignis, das man feiern will.
      let anlaesse = [];
      if (neu) {
        try {
          const spiel = {
            date: formData.date, goalsa: formData.goalsa, goalsb: formData.goalsb,
            goalslista: formData.goalslista, goalslistb: formData.goalslistb,
          };
          const rekorde = rekordeDesSpiels(spiel, recentMatches || []);
          anlaesse = [
            ...rekorde.map((r) => ({ titel: r.titel, zusatz: r.text })),
            // Wer schon mit seiner Bestleistung dasteht, braucht den Hattrick nicht auch noch.
            ...hattricks(spiel).filter((h) => !rekorde.some((r) => r.id === `einzel-${h.name}`))
              .map((h) => ({ titel: h.titel, zusatz: h.name })),
          ];
        } catch {
          // Eine Jubelmeldung darf das Speichern nicht gefaehrden.
        }
      }
      if (anlaesse.length) feiere(anlaesse);
      else celebrate();

      if (!auftrag.editId) meldeNeuesSpiel(auftrag, result.matchId);
      // Eingebettet: der Aufrufer haengt uns aus. Ohne diese Meldung tat der
      // naechste Tipp auf "Spiel eintragen" gar nichts.
      onBeendet?.();
    } catch (error) {
      console.error('Match submission error:', error);
      hapticError();
      toast.error(error.message || 'Fehler beim Hinzufügen des Spiels');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = () => {
    // Basic requirements
    if (!formData.date) return false;
    
    // No draws allowed - one team must win
    if (formData.goalsa === formData.goalsb) return false;
    
    // At least one goal must be scored (no 0:0 matches)
    if (formData.goalsa === 0 && formData.goalsb === 0) return false;
    
    // SdS (Spieler des Spiels) must be selected
    if (!formData.manofthematch || formData.manofthematch.trim() === '') return false;
    
    // Zu jedem Tor gehört ein Schütze. Ausnahme: ein Spiel, das schon mit
    // dieser Lücke in der Datenbank steht — dort ist es ein Hinweis, sonst
    // liessen sich die Altlasten aus FC25 nicht einmal mehr im Datum
    // korrigieren, ohne die Schützen von damals zu rekonstruieren.
    if (!lueckeBeimLaden) {
      if (fehlendeSchuetzen('AEK') > 0) return false;
      if (fehlendeSchuetzen('Real') > 0) return false;
    }

    return true;
  };

  /** Wie viele Tore eines Teams haben (noch) keinen Schützen? */
  const fehlendeSchuetzen = (team) => {
    const tore = team === 'AEK' ? formData.goalsa : formData.goalsb;
    if (!(tore > 0)) return 0;
    const liste = team === 'AEK' ? formData.goalslista : formData.goalslistb;
    const eigentore = (team === 'AEK' ? formData.ownGoalsB : formData.ownGoalsA) || 0;
    const belegt = liste.reduce((sum, s) => sum + s.count, 0) + eigentore;
    return Math.max(0, tore - belegt);
  };

  // Get validation status for UI feedback
  const getValidationStatus = () => {
    const issues = [];
    
    if (!formData.date) issues.push('Datum fehlt');
    if (formData.goalsa === 0 && formData.goalsb === 0) issues.push('Mindestens ein Tor erforderlich');
    if (formData.goalsa === formData.goalsb && (formData.goalsa > 0 || formData.goalsb > 0)) issues.push('Unentschieden nicht erlaubt');
    if (!formData.manofthematch || formData.manofthematch.trim() === '') issues.push('Spieler des Spiels fehlt');
    
    // Fehlende Schützen sind bei Altlasten kein Hinderungsgrund mehr, sollen
    // aber trotzdem in der Liste stehen — nur eben als Hinweis.
    if (!lueckeBeimLaden) {
      for (const team of ['AEK', 'Real']) {
        const fehlt = fehlendeSchuetzen(team);
        if (fehlt > 0) {
          const tore = team === 'AEK' ? formData.goalsa : formData.goalsb;
          issues.push(`${getTeamDisplay(team)} Torschützen fehlen (${tore - fehlt}/${tore})`);
        }
      }
    }
    
    return {
      isValid: issues.length === 0,
      issues: issues
    };
  };

  // Helper functions for card management
  const adjustCards = (cardType, delta) => {
    const newValue = Math.max(0, (formData[cardType] || 0) + delta);
    updateFormData({ [cardType]: newValue });
  };

  // Helper functions for live goal scoring
  const getTeamPlayers = (teamName) => {
    if (!players) return [];
    return players.filter(p => p.team === teamName);
  };

  // Get filtered players for man of the match
  const getFilteredPlayersForMOTM = () => {
    if (!players) return [];
    if (formData.motmTeamFilter === 'all') return players;
    return players.filter(p => p.team === formData.motmTeamFilter);
  };

  // Haeufigste Torschuetzen der letzten Spiele — als Ein-Tipp-Vorschlaege.
  // Spart beim Erfassen den Umweg ueber das Auswahlmenue.
  const frequentScorers = (team) => {
    const field = team === 'AEK' ? 'goalslista' : 'goalslistb';
    const already = new Set((formData[field] || []).map((s) => s.player));

    // Nur wer HEUTE in diesem Kader steht.
    //
    // Die Vorschlaege kommen aus den Torschuetzenlisten der letzten zehn
    // Spiele — und die reichen ueber Wechsel hinweg. Wer waehrend seiner Zeit
    // bei Philip fuer Real getroffen hat, wurde deshalb weiter unter Real
    // vorgeschlagen, obwohl er laengst bei Alexander spielt. Ein Fehltipp
    // reicht dann, und derselbe Mensch steht als Torschuetze fuer BEIDE
    // Mannschaften im selben Spiel — was nicht sein kann und die Zuordnung
    // "Tore je Seite" verfaelscht.
    const imKader = new Set(getTeamPlayers(team).map((p) => p.name));

    const tally = {};
    for (const m of (recentMatches || []).slice(0, 10)) {
      let list = m[field];
      try { if (typeof list === 'string') list = JSON.parse(list) || []; } catch { list = []; }
      for (const g of (Array.isArray(list) ? list : [])) {
        const name = typeof g === 'object' && g !== null ? g.player : g;
        const cnt = typeof g === 'object' && g !== null ? (g.count || 1) : 1;
        if (!name || String(name).startsWith('Eigentore_') || already.has(name)) continue;
        if (!imKader.has(name)) continue;
        tally[name] = (tally[name] || 0) + cnt;
      }
    }
    return Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
  };

  // Add goal to a specific player
  const addPlayerGoal = (team, playerName) => {
    const fieldName = team === 'AEK' ? 'goalslista' : 'goalslistb';

    // Niemand trifft in einem Spiel fuer beide Mannschaften.
    //
    // Der zweite Riegel neben den gefilterten Vorschlaegen: hier kommen ALLE
    // Wege an — Schnellknopf, Auswahlliste, ein wiederhergestellter Entwurf.
    // Waere das erlaubt, bekaeme derselbe Mensch fuer dasselbe Spiel Tore auf
    // beiden Seiten gutgeschrieben, und toreFuerSeite() zoege sie sich
    // gegenseitig ab. Ein Eigentor ist der einzige Fall, in dem ein Tor fuer
    // die andere Seite zaehlt — und das steht als "Eigentore_…" in der Liste,
    // nicht unter seinem Namen.
    const gegenFeld = team === 'AEK' ? 'goalslistb' : 'goalslista';
    if ((formData[gegenFeld] || []).some((s) => s.player === playerName)) {
      toast.error(`${playerName} steht schon bei ${getTeamDisplay(team === 'AEK' ? 'Real' : 'AEK')}. `
        + 'Für beide Mannschaften geht nicht.');
      return;
    }
    
    updateFormData({
      [fieldName]: formData[fieldName].map(scorer => 
        scorer.player === playerName 
          ? { ...scorer, count: scorer.count + 1 }
          : scorer
      ).concat(
        formData[fieldName].find(s => s.player === playerName) 
          ? [] 
          : [{ player: playerName, count: 1 }]
      )
    });
  };

  // Remove goal from a specific player
  const removePlayerGoal = (team, playerName) => {
    const fieldName = team === 'AEK' ? 'goalslista' : 'goalslistb';
    
    updateFormData({
      [fieldName]: formData[fieldName]
        .map(scorer => scorer.player === playerName 
          ? { ...scorer, count: Math.max(0, scorer.count - 1) }
          : scorer
        )
        .filter(scorer => scorer.count > 0)
    });
  };


  // Add/remove own goals
  const adjustOwnGoals = (team, delta) => {
    const fieldName = team === 'AEK' ? 'ownGoalsA' : 'ownGoalsB';
    const newValue = Math.max(0, formData[fieldName] + delta);
    updateFormData({ [fieldName]: newValue });
  };

  // Add scorer from dropdown
  const addScorer = (team, playerName) => {
    if (!playerName) return;
    const fieldName = team === 'AEK' ? 'goalslista' : 'goalslistb';
    
    const existingScorer = formData[fieldName].find(s => s.player === playerName);
    if (existingScorer) {
      // If player already exists, increment count
      updateFormData({
        [fieldName]: formData[fieldName].map(scorer => 
          scorer.player === playerName 
            ? { ...scorer, count: scorer.count + 1 }
            : scorer
        )
      });
    } else {
      // Add new scorer
      updateFormData({
        [fieldName]: [...formData[fieldName], { player: playerName, count: 1 }]
      });
    }
  };

  // Dieselbe Rechnung wie beim Buchen, siehe utils/spielBuchung.js.
  const previewEchtgeld = () => {
    if (formData.goalsa === formData.goalsb || !finances) return null;
    const konten = {
      AEK: finances.find((f) => f.team === 'AEK'),
      Real: finances.find((f) => f.team === 'Real'),
    };
    const loser = formData.goalsa > formData.goalsb ? 'Real' : 'AEK';
    const { echtgeld } = berechneSpiel({
      konten, loser, winner: loser === 'AEK' ? 'Real' : 'AEK',
      prizeaek: formData.prizeaek, prizereal: formData.prizereal,
      sdsTeam: players?.find((p) => p.name === formData.manofthematch)?.team ?? null,
    });
    return {
      loser, loserBetrag: echtgeld,
      aekBalance: konten.AEK?.balance || 0, realBalance: konten.Real?.balance || 0,
    };
  };

  const echtgeldPreview = previewEchtgeld();

  // Compact +/- stepper used for scorers, own goals and cards
  const renderStepper = (value, onDec, onInc, decDisabled = false) => (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onDec}
        // 40 statt 32 Pixel, passend zum dokumentierten Kompromiss fuer
          // dichte Bedienelemente. Diese Knoepfe werden bei jedem Spiel
          // mehrfach getroffen — Tore zaehlen ist die haeufigste Eingabe
          // der ganzen App.
        className="w-10 h-10 rounded-lg bg-bg-secondary border border-border-light text-text-secondary hover:bg-bg-hover flex items-center justify-center text-lg font-semibold disabled:opacity-40 transition-colors"
        disabled={loading || decDisabled}
      >
        −
      </button>
      <span className="w-7 text-center font-bold text-text-primary tabular-nums">{value}</span>
      <button
        type="button"
        onClick={onInc}
        className="w-10 h-10 rounded-lg bg-system-green/15 text-system-green hover:bg-system-green/25 flex items-center justify-center text-lg font-semibold disabled:opacity-40 transition-colors"
        disabled={loading}
      >
        +
      </button>
    </div>
  );

  // One team's scoring column (scorers list + add dropdown + own goals)
  const renderTeamScoring = (team) => {
    const isAek = team === 'AEK';
    const accent = isAek ? 'text-system-blue' : 'text-system-red';
    const fieldName = isAek ? 'goalslista' : 'goalslistb';
    const ownField = isAek ? 'ownGoalsA' : 'ownGoalsB';
    const opponent = isAek ? 'Real' : 'AEK';

    return (
      <div className="space-y-2">
        <h5 className={`text-xs font-semibold ${accent} flex items-center gap-1.5`}>
          <TeamLogo team={team.toLowerCase()} size="xs" />{getTeamDisplay(team)}
        </h5>

        {formData[fieldName].map((scorer, index) => (
          <div key={`${team}-${scorer.player}-${index}`} className="flex items-center justify-between gap-2 bg-bg-tertiary rounded-lg p-2">
            <div className="min-w-0">
              <div className="text-sm font-medium text-text-primary truncate">{scorer.player}</div>
              <div className="text-[0.6875rem] text-text-muted">{scorer.count} Tor{scorer.count !== 1 ? 'e' : ''}</div>
            </div>
            {renderStepper(
              scorer.count,
              () => removePlayerGoal(team, scorer.player),
              () => addPlayerGoal(team, scorer.player)
            )}
          </div>
        ))}

        {(() => {
          const suggestions = frequentScorers(team);
          if (suggestions.length === 0) return null;
          return (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => { hapticLight(); addPlayerGoal(team, name); }}
                  disabled={loading}
                  className="btn-compact chip chip-gray hover:bg-bg-hover transition-colors"
                  title={`${name} als Torschütze hinzufügen`}
                >
                  + {name}
                </button>
              ))}
            </div>
          );
        })()}

        <select
          onChange={(e) => { if (e.target.value) { addScorer(team, e.target.value); e.target.value = ''; } }}
          className="form-input text-sm"
          disabled={loading}
        >
          <option value="">+ Torschütze hinzufügen</option>
          {getTeamPlayers(team).map((player) => (
            <option key={player.id} value={player.name}>
              {player.name} ({player.position})
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-2 rounded-lg p-2 bg-system-orange/10">
          <div className="min-w-0">
            <div className="text-sm font-medium text-text-primary">Eigentore</div>
            <div className="text-[0.6875rem] text-text-muted">Zählen für {getTeamDisplay(opponent)}</div>
          </div>
          {renderStepper(
            formData[ownField],
            () => adjustOwnGoals(team, -1),
            () => adjustOwnGoals(team, 1),
            formData[ownField] === 0
          )}
        </div>
      </div>
    );
  };

  // One card counter (yellow/red) for a team
  // Das Kartensymbol als farbiges Rechteck statt als Emoji 🟨/🟥 — dieselbe
  // Loesung wie im Sperren-Bereich. Emojis brachen dort auf dem Handy mitten
  // im Paar um und sehen auf jedem Geraet anders aus.
  const renderCardCounter = (farbe, text, field) => (
    <div>
      <label className="flex items-center gap-1.5 text-[0.6875rem] text-text-muted mb-1">
        <span className={`inline-block w-2.5 h-3.5 rounded-[2px] ${farbe}`} aria-hidden="true" />
        {text}
      </label>
      <div className="flex items-center justify-between bg-bg-tertiary rounded-lg px-2 py-1.5">
        {renderStepper(
          formData[field] || 0,
          () => adjustCards(field, -1),
          () => adjustCards(field, 1),
          (formData[field] || 0) <= 0
        )}
      </div>
    </div>
  );

  return (
    <div className="contents">
      {showLive && (
        <LiveMatchModal
          players={players}
          onClose={() => { setShowLive(false); onBeendet?.(); }}
          onFinish={handleLiveFinish}
        />
      )}

      {/* Match Modal — rendered in a portal so `position: fixed` is relative to
          the viewport (a transformed .tab-transition ancestor would otherwise
          become the containing block and misplace/mis-size the dialog). */}
      {/* ABSTÄNDE AUS DEN SAFE-AREA-WERTEN, NICHT GERATEN.
          Vorher: `p-2` am Schleier (8px) und `maxHeight: calc(100dvh - 1rem)`.
          Auf einem iPhone mit Dynamic Island sind 8px nach oben zu wenig — die
          Überschrift sitzt fast in der Insel. Unten war es umgekehrt zu viel,
          siehe den Kommentar am Scroll-Bereich.

          `env(safe-area-inset-*)` liefert, was das Gerät wirklich frei haben
          will; `max(…)` sorgt dafür, dass auf Geräten ohne Insel (und im
          Browser, wo die Werte 0 sind) der normale Abstand bleibt. Die Höhe
          zieht beide Einzüge ab, sonst ragt die Karte darunter hinaus.

          Als Kommentar HIER und nicht hinter `createPortal((`: dort liest JSX
          die geschweifte Klammer als Objektliteral, und der Build bricht mit
          einem Fehler auf der Zeile danach ab. */}
      {showModal && createPortal((
        <div role="dialog" aria-modal="true" aria-label={editingMatchId ? "Spiel bearbeiten" : "Neues Spiel"} className="fixed inset-0 modal-schleier flex items-center justify-center z-[60] px-2 sm:px-4"
             style={{
               paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
               paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
             }}>
          <div
            className="bg-bg-secondary rounded-lg w-full max-w-lg modal-content match-modal-content modal-mobile-safe flex flex-col"
            style={{
              maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px)'
                + ' - env(safe-area-inset-bottom, 0px) - 1rem)',
            }}
          >
            {/* OBEN KEINE POLSTERUNG AM SCROLL-BEREICH — die liefert der Kopf.
                `position: sticky` mit `top-0` klebt an der Kante der
                POLSTERUNG, nicht am Rand des Bereichs. Mit `pt-4` hier blieb
                darüber ein 16px hoher Streifen (gemessen: Kopf bei 25, Bereich
                bei 9), durch den der Inhalt sichtbar durchlief. Ein negatives
                Margin am Kopf half nicht — es verschiebt die Box, nicht die
                Klebekante. */}
            {/* KEIN `mobile-safe-bottom` IM MODAL.
                Die Klasse setzt `padding-bottom: calc(5rem + safe-area)`,
                unter einem Breakpoint sogar 6rem — also 80 bis 96px. Sie ist
                für SEITEN gedacht, die hinter der unteren Navigationsleiste
                liegen. In einem Modal gibt es die nicht, das Modal deckt sie
                ab: die 80px waren leerer Raum unter dem letzten Knopf, und
                genau das war „unten zu viel".

                Jetzt nur so viel, wie der Home-Indicator braucht, mindestens
                aber ein normaler Abstand. */}
            <div ref={scrollBereichRef}
                 className="px-4 sm:px-6 overflow-y-auto flex-1 min-h-0"
                 style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}>
              {/* DER KLEBENDE KOPF MUSS DIE GANZE BREITE DECKEN.
                  Gemessen auf 375px: der Scroll-Bereich lief von 9 bis 366,
                  der Kopf nur von 25 bis 350 — links und rechts blieben je
                  16px frei, weil der Scroll-Bereich `p-4` hat und der Kopf
                  innerhalb dieser Polsterung sitzt. Durch diese zwei Spalten
                  scrollte der Inhalt ungehindert am Kopf vorbei, also neben
                  Überschrift und Sprungleiste sichtbar durch.

                  `-mx-4 px-4` zieht den Kopf in die Polsterung hinein, ohne
                  sie für den übrigen Inhalt zu ändern. Ab sm entsprechend 6.

                  Dazu `-mt-4 pt-4`: oben blieb sonst ein 16px hoher Streifen
                  über dem Kopf, durch den derselbe Inhalt lief. */}
              <div ref={modalKopfRef}
                   // backdrop-blur: --bg-secondary ist zu 95% deckend (der
                   // Kartenton ist bewusst leicht durchscheinend). Hinter
                   // einem KLEBENDEN Kopf laeuft dadurch der Inhalt mit 5%
                   // durch und hinterlaesst beim Scrollen einen Schleier aus
                   // lesbarem Text. Derselbe Weg wie beim klebenden Kopf in
                   // TeamTrackerTab: durchscheinend plus Weichzeichner, dann
                   // ist es Unschaerfe statt Text.
                   className="sticky top-0 z-10 bg-bg-secondary backdrop-blur-sm mb-3 -mx-4 px-4 pt-4 pb-2.5 sm:-mx-6 sm:px-6">
                <div className="flex justify-between items-center mb-2.5">
                  <h3 className="karten-titel">{
                    /* editingMatchId fehlte hier: beim Bearbeiten eines
                       gespeicherten Spiels stand "Neues Spiel" ueber dem
                       Formular, obwohl der Hinweis darunter vom Ersetzen
                       sprach. Vorher fiel das kaum auf, weil man dafuer in
                       die Verwaltung wechselte — aus der Liste geoeffnet
                       steht es direkt neben dem Spiel, das man anklickt. */
                    editingMatchId ? 'Spiel bearbeiten'
                      : editingDraftId ? 'Entwurf bearbeiten'
                      : 'Neues Spiel'
                  }</h3>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <SchnellKnopf />
                    <button type="button" onClick={closeModal} disabled={loading} aria-label="Schließen (als Entwurf speichern)"
                            className="w-10 h-10 rounded-full bg-bg-tertiary text-text-secondary flex items-center justify-center">
                      <Icon name="x" size={18} strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
                <FormularSprungleiste containerRef={scrollBereichRef} kopfRef={modalKopfRef} />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {editingMatchId && (
                  <div className="rounded-xl bg-system-yellow/10 border border-system-yellow/40 px-3 py-2 text-footnote text-system-yellow">
                    Bearbeitung: Speichern ersetzt das ursprüngliche Spiel — alte Buchungen
                    (Preisgeld, Tore, SdS, Echtgeld) werden zurückgerollt und neu gebucht.
                  </div>
                )}
                {/* Fixed Teams Display */}
                <div className="bg-bg-tertiary rounded-xl p-4">
                  <div className="flex items-center justify-center gap-4">
                    <div className="flex flex-col items-center gap-1.5">
                      <TeamLogo team="aek" size="md" />
                      <span className="text-xs font-semibold text-system-blue text-center">{getTeamDisplay('AEK')}</span>
                    </div>
                    <div className="text-text-tertiary font-bold">vs</div>
                    <div className="flex flex-col items-center gap-1.5">
                      <TeamLogo team="real" size="md" />
                      <span className="text-xs font-semibold text-system-red text-center">{getTeamDisplay('Real')}</span>
                    </div>
                  </div>
                </div>

                {/* Date */}
                <div data-abschnitt="datum">
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Datum *
                  </label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleInputChange('date', e.target.value)}
                    className="form-input"
                    required
                    disabled={loading}
                  />
                </div>

                {/* Live Goal Scoring */}
                <div className="border-t border-border-light pt-4" data-abschnitt="tore">
                  <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="football" size={16} strokeWidth={2.2} className="text-system-green" />Live Torwertung</h4>

                  {/* Compact score display */}
                  <div className="rounded-xl p-4 mb-4 text-center bg-bg-tertiary">
                    <div className="flex items-center justify-center gap-4 mb-1">
                      <TeamLogo team="aek" size="md" />
                      <div className="text-3xl font-bold tabular-nums">
                        <span className="text-system-blue">{formData.goalsa}</span>
                        <span className="mx-3 text-text-tertiary">:</span>
                        <span className="text-system-red">{formData.goalsb}</span>
                      </div>
                      <TeamLogo team="real" size="md" />
                    </div>
                    {(formData.goalsa > 0 || formData.goalsb > 0) && (
                      <div className="text-xs font-medium text-text-secondary mt-1">
                        {formData.goalsa > formData.goalsb ? `${getTeamDisplay('AEK')} führt` :
                         formData.goalsb > formData.goalsa ? `${getTeamDisplay('Real')} führt` : 'Unentschieden'}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {renderTeamScoring('AEK')}
                    {renderTeamScoring('Real')}
                  </div>
                </div>

                {/* Cards */}
                <div className="border-t border-border-light pt-4" data-abschnitt="karten">
                  <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="ban" size={16} strokeWidth={2.2} className="text-system-red" />Karten</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-system-blue flex items-center gap-1.5"><TeamLogo team="aek" size="xs" />{getTeamDisplay('AEK')}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {renderCardCounter('bg-system-yellow', 'Gelb', 'yellowa')}
                        {renderCardCounter('bg-system-red', 'Rot', 'reda')}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-system-red flex items-center gap-1.5"><TeamLogo team="real" size="xs" />{getTeamDisplay('Real')}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {renderCardCounter('bg-system-yellow', 'Gelb', 'yellowb')}
                        {renderCardCounter('bg-system-red', 'Rot', 'redb')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Player of the Match */}
                <div className="border-t pt-4" data-abschnitt="sds">
                  <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="star" size={16} strokeWidth={2.2} className="text-system-orange" />Spieler des Spiels</h4>
                  
                  {/* Team Filter */}
                  <div className="mb-3">
                    <label className="block text-xs text-text-muted mb-2">Team Filter:</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleInputChange('motmTeamFilter', 'all')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                          formData.motmTeamFilter === 'all'
                            ? 'bg-gray-600 text-white'
                            : 'bg-bg-tertiary text-text-secondary hover:bg-bg-hover'
                        }`}
                        disabled={loading}
                      >
                        Alle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInputChange('motmTeamFilter', 'AEK')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                          formData.motmTeamFilter === 'AEK'
                            ? 'bg-system-blue text-white'
                            : 'bg-system-blue/15 text-system-blue hover:bg-system-blue/25'
                        }`}
                        disabled={loading}
                      >
                        {getTeamDisplay('AEK')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInputChange('motmTeamFilter', 'Real')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                          formData.motmTeamFilter === 'Real'
                            ? 'bg-system-red text-white'
                            : 'bg-system-red/15 text-system-red hover:bg-system-red/25'
                        }`}
                        disabled={loading}
                      >
                        {getTeamDisplay('Real')}
                      </button>
                    </div>
                  </div>
                  
                  {/* Player Selection */}
                  <select
                    value={formData.manofthematch}
                    onChange={(e) => handleInputChange('manofthematch', e.target.value)}
                    className="form-input"
                    disabled={loading}
                  >
                    <option value="">Keinen Spieler auswählen</option>
                    {getFilteredPlayersForMOTM().map((player) => (
                      <option key={player.id} value={player.name}>
                        {player.name} ({getTeamDisplay(player.team)} · {player.position})
                      </option>
                    ))}
                  </select>
                  {(!players || players.length === 0) && (
                    <p className="text-xs text-text-muted mt-1">
                      Keine Spieler verfügbar. Lege zuerst Spieler an.
                    </p>
                  )}
                </div>

                {/* Prize Money */}
                <div className="border-t pt-4" data-abschnitt="geld">
                  <h4 className="karten-titel mb-3 inline-flex items-center gap-2"><Icon name="euro" size={16} strokeWidth={2.2} className="text-system-green" />Preisgelder (automatisch berechnet)</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Kein Eingabefeld: die Betraege werden gerechnet, nicht
                        getippt. Als <input type="number"> stand hier "1000000"
                        statt "1.000.000 €" — zwei Zeilen weiter unten steht
                        dieselbe Zahl bereits formatiert. */}
                    {[['AEK', formData.prizeaek], ['Real', formData.prizereal]].map(([team, betrag]) => (
                      <div key={team}>
                        <label className="block text-sm font-medium text-text-primary mb-2">
                          Preisgeld {getTeamDisplay(team)} (€)
                        </label>
                        <div className="form-input bg-bg-tertiary num-tabular"
                             aria-label={`Preisgeld ${getTeamDisplay(team)}`}>
                          {(Number(betrag) || 0).toLocaleString('de-DE')} €
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-text-muted mt-2">
                    Der Sieger bekommt 1 Mio €, abzüglich 50.000 € je Gegentor, 20.000 € je gelbe und 50.000 € je rote Karte.
                  </p>
                </div>

                {/* Match Summary Preview */}
                {isFormValid() && (
                  <div className="bg-system-green/10 border border-system-green/25 rounded-lg p-4">
                    <h5 className="font-medium text-system-green mb-3 flex items-center">
                      <Icon name="check" size={16} strokeWidth={2.6} className="mr-2" />
                      Spiel-Zusammenfassung
                    </h5>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-system-green">Datum:</span>
                        <span className="font-medium text-system-green">{new Date(formData.date).toLocaleDateString('de-DE')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-system-green">Ergebnis:</span>
                        <span className="font-medium text-system-green">{getTeamDisplay('AEK')} {formData.goalsa} : {formData.goalsb} {getTeamDisplay('Real')}</span>
                      </div>
                      {formData.manofthematch && (
                        <div className="flex justify-between">
                          <span className="text-system-green">Spieler des Spiels:</span>
                          <span className="font-medium text-system-green">{formData.manofthematch}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-system-green">Preisgelder:</span>
                        <span className="font-medium text-system-green">
                          {getTeamDisplay('AEK')} {formData.prizeaek.toLocaleString('de-DE')} €, {getTeamDisplay('Real')} {formData.prizereal.toLocaleString('de-DE')} €
                        </span>
                      </div>
                      {echtgeldPreview && (
                        <div className="mt-2 pt-2 border-t border-system-green/25">
                          <div className="flex justify-between">
                            <span className="text-system-green inline-flex items-center gap-1.5"><Icon name="swap" size={13} strokeWidth={2.1} /> Echtgeld-Ausgleich:</span>
                            <span className="font-bold text-system-red">{getTeamDisplay(echtgeldPreview.loser)} zahlt {echtgeldPreview.loserBetrag} €</span>
                          </div>
                          <div className="mt-1 text-xs text-system-green italic">
                            Kontostand: {getTeamDisplay('AEK')} {echtgeldPreview.aekBalance.toLocaleString('de-DE')} € / {getTeamDisplay('Real')} {echtgeldPreview.realBalance.toLocaleString('de-DE')} €
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Live Echtgeld preview even before form is fully valid (when score is known) */}
                {!isFormValid() && echtgeldPreview && (
                  <div className="bg-system-blue/10 border border-system-blue/25 rounded-lg p-3">
                    <h5 className="font-medium text-system-blue mb-2 flex items-center text-sm">
                      Echtgeld-Vorschau
                    </h5>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-system-blue">Verlierer zahlt:</span>
                        <span className="font-bold text-system-red">{getTeamDisplay(echtgeldPreview.loser)} {echtgeldPreview.loserBetrag} €</span>
                      </div>
                      <div className="text-xs text-system-blue italic">
                        Kontostand: {getTeamDisplay('AEK')} {echtgeldPreview.aekBalance.toLocaleString('de-DE')} € / {getTeamDisplay('Real')} {echtgeldPreview.realBalance.toLocaleString('de-DE')} €
                      </div>
                    </div>
                  </div>
                )}

                {/* Hinweis auf fehlende Torschützen.
                    Bei einem NEUEN Spiel sperrt die Prüfung ohnehin — dann
                    steht der Grund unten in der Liste. Dieser Kasten ist für
                    die Altlasten aus FC25: dort ist Speichern erlaubt, damit
                    man etwa das Datum korrigieren kann, aber es soll nicht
                    unbemerkt bleiben. */}
                {lueckeBeimLaden && (fehlendeSchuetzen('AEK') > 0 || fehlendeSchuetzen('Real') > 0) && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-system-orange/10">
                    <Icon name="warning" size={16} strokeWidth={2.2}
                          className="text-system-orange flex-shrink-0 mt-0.5" />
                    <div className="text-caption1 text-text-secondary">
                      <div className="font-semibold text-text-primary mb-0.5">
                        Torschützen fehlen
                      </div>
                      {['AEK', 'Real'].map((team) => {
                        const fehlt = fehlendeSchuetzen(team);
                        if (fehlt === 0) return null;
                        const tore = team === 'AEK' ? formData.goalsa : formData.goalsb;
                        return (
                          <div key={team} className="num-tabular">
                            {getTeamDisplay(team)}: {tore - fehlt} von {tore} Toren zugeordnet
                          </div>
                        );
                      })}
                      <div className="mt-1">
                        Dieses Spiel wurde ohne vollständige Schützen gespeichert. Es lässt sich so
                        auch wieder sichern — die Spieler-Statistik zählt diese Tore aber niemandem zu.
                      </div>
                    </div>
                  </div>
                )}

                {/* Enhanced Validation Status */}
                {!isFormValid() && (
                  <div className="bg-system-red/10 border border-system-red/25 rounded-lg p-3">
                    <div className="flex items-start">
                      <div className="text-system-red mr-2 mt-1"><Icon name="warning" size={16} strokeWidth={2.1} /></div>
                      <div className="flex-1">
                        <h5 className="font-medium text-system-red mb-1">Formular unvollständig</h5>
                        <ul className="text-sm text-system-red space-y-1">
                          {getValidationStatus().issues.map((issue, index) => (
                            <li key={index} className="flex items-start">
                              <span className="mr-2">•</span>
                              <span>{issue}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Buttons */}
                <div className="pt-4 pb-20 sm:pb-4 space-y-2">
                  {/* Save as draft — works even when the form is still incomplete */}
                  {!editingMatchId && (
                  <button
                    type="button"
                    onClick={saveDraft}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-xl font-medium btn-soft btn-soft-orange inline-flex items-center justify-center gap-2"
                  >
                    <Icon name="save" size={16} strokeWidth={2} />
                    {editingDraftId ? 'Entwurf aktualisieren' : 'Als Entwurf speichern'}
                  </button>
                  )}
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="flex-1 px-4 py-2.5 border border-border-light rounded-xl text-text-secondary hover:bg-bg-tertiary transition-colors"
                      disabled={loading}
                    >
                      Schließen
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !isFormValid()}
                      className={`flex-1 px-4 py-2.5 rounded-xl font-medium transition-colors ${
                        isFormValid()
                          ? 'btn-brand'
                          : 'bg-bg-tertiary text-text-tertiary cursor-not-allowed'
                      } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {loading ? (
                        <div className="flex items-center justify-center">
                          <div className="spinner w-4 h-4 mr-2"></div>
                          Speichern...
                        </div>
                      ) : (
                        isFormValid() ? 'Abschließen & speichern' : (getValidationStatus().issues[0] || 'Eingaben unvollständig')
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      ), document.body)}
    </div>
  );
}