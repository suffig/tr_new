import Icon from '../icons/Icon';
import HorizontalNavigation from '../HorizontalNavigation';
import { useState, useEffect, useRef } from 'react';
import { zahl } from '../../utils/zahlen';
import toast from 'react-hot-toast';
import { P_COLORS, STORAGE_KEY, loadData, mkInitial } from './abend/spielersaufen/daten';
import Vorbereitung from './abend/spielersaufen/Vorbereitung';
import Aufstellung from './abend/spielersaufen/Aufstellung';
import Auslosung from './abend/spielersaufen/Auslosung';
import Zaehler from './abend/spielersaufen/Zaehler';
import Endergebnis from './abend/spielersaufen/Endergebnis';

// ─────────────────────────────────────────────────────────────────────────────
export default function SpielersaufenTab() {
  const [data, setData]     = useState(loadData);
  const [section, setSection] = useState('setup');
  const [shotFlash, setShotFlash] = useState(new Set()); // participantIds flashing

  // Setup form
  const [newPName, setNewPName]   = useState('');
  const [editingP, setEditingP]   = useState(null);

  // Aufstellung form
  const [newPl, setNewPl]         = useState({ teamId:'home', name:'', number:'' });
  const [editingPl, setEditingPl] = useState(null);
  const [subState, setSubState]   = useState(null);
  const [bulkInput, setBulkInput] = useState('');
  const [showBulk, setShowBulk]   = useState(false);
  const [bulkTeam, setBulkTeam]   = useState('home');

  // Counter UI
  const [showOverview, setShowOverview] = useState(false);

  // Live game timer
  const [elapsed, setElapsed] = useState(0); // seconds
  const timerRef = useRef(null);

  useEffect(() => {
    if (data.currentGame.active && data.currentGame.startedAt) {
      const tick = () => {
        const secs = Math.floor((Date.now() - new Date(data.currentGame.startedAt).getTime()) / 1000);
        setElapsed(secs);
      };
      tick();
      timerRef.current = setInterval(tick, 1000);
    } else {
      clearInterval(timerRef.current);
      setElapsed(0);
    }
    return () => clearInterval(timerRef.current);
  }, [data.currentGame.active, data.currentGame.startedAt]);

  const fmtElapsed = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  };

  // persist
  const save = (d) => { setData(d); localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); };

  // ════════════════ COMPUTED ════════════════════════════════════════════════
  // Total mentions for a participant (sum across ALL their players) – used for shot logic
  const mentionsFor = (pId) =>
    (data.assignments[pId] || []).reduce((s, a) => s + (data.currentGame.mentions[a.playerId] || 0), 0);

  // Shots = floor(totalMentions / threshold)  ← participant-level (as requested)
  const shotsFor = (pId) => Math.floor(mentionsFor(pId) / data.settings.mentionsPerShot);

  // How many more mentions until the NEXT shot
  const nextShotIn = (pId) => {
    const total = mentionsFor(pId);
    const rem   = total % data.settings.mentionsPerShot;
    return rem === 0 ? data.settings.mentionsPerShot : data.settings.mentionsPerShot - rem;
  };

  const totalShotsAll   = () => data.participants.reduce((s, p) => s + shotsFor(p.id), 0);
  const activePCount    = (tid) => data.teams[tid].players.filter(p => p.active).length;
  const allActivePlayers = () => {
    const out = [];
    for (const [teamId, team] of Object.entries(data.teams))
      for (const p of team.players)
        if (p.active) out.push({ ...p, teamId, teamName: team.name, teamColor: team.color });
    return out;
  };
  const takenIds = (excludePId = null) => {
    const ids = new Set();
    for (const [pid, arr] of Object.entries(data.assignments))
      if (pid !== excludePId) arr.forEach(a => ids.add(a.playerId));
    return ids;
  };
  const lastGame = data.games[data.games.length - 1] || null;

  // ════════════════ SETTINGS ════════════════════════════════════════════════
  const setMPS = (v) => {
    const val = Math.max(1, zahl(v) || 1);
    save({ ...data, settings: { ...data.settings, mentionsPerShot: val } });
  };

  // ════════════════ PARTICIPANTS ════════════════════════════════════════════
  const addParticipant = () => {
    const name = newPName.trim(); if (!name) return;
    const id = `p_${Date.now()}`;
    const colorIndex = data.participants.length % P_COLORS.length;
    save({ ...data, participants: [...data.participants, { id, name, colorIndex }] });
    setNewPName('');
  };

  const delParticipant = (id) => {
    const asgn = { ...data.assignments }; delete asgn[id];
    save({ ...data, participants: data.participants.filter(p => p.id !== id), assignments: asgn });
  };

  const confirmRenameP = () => {
    if (!editingP) return;
    save({ ...data, participants: data.participants.map(p => p.id === editingP.id ? { ...p, name: editingP.name } : p) });
    setEditingP(null);
  };

  // ════════════════ TEAMS ═══════════════════════════════════════════════════
  const setTeamField = (tid, key, val) =>
    save({ ...data, teams: { ...data.teams, [tid]: { ...data.teams[tid], [key]: val } } });

  const addPlayer = () => {
    const name = newPl.name.trim(); if (!name) return;
    const player = { id: `pl_${Date.now()}`, name, number: newPl.number.trim(), active: true };
    save({ ...data, teams: { ...data.teams, [newPl.teamId]: { ...data.teams[newPl.teamId], players: [...data.teams[newPl.teamId].players, player] } } });
    setNewPl(p => ({ ...p, name: '', number: '' }));
  };

  const saveEditPl = () => {
    if (!editingPl) return;
    save({ ...data, teams: { ...data.teams, [editingPl.teamId]: { ...data.teams[editingPl.teamId],
      players: data.teams[editingPl.teamId].players.map(p =>
        p.id === editingPl.id ? { ...p, name: editingPl.name, number: editingPl.number } : p)
    }}});
    setEditingPl(null);
  };

  const toggleActive = (teamId, playerId) => {
    const pl = data.teams[teamId].players.find(p => p.id === playerId); if (!pl) return;
    const newActive = !pl.active;
    let asgn = { ...data.assignments };
    if (!newActive)
      for (const [pid, arr] of Object.entries(asgn)) asgn[pid] = arr.filter(a => a.playerId !== playerId);
    save({ ...data, assignments: asgn,
      teams: { ...data.teams, [teamId]: { ...data.teams[teamId],
        players: data.teams[teamId].players.map(p => p.id === playerId ? { ...p, active: newActive } : p) }}});
  };

  const removePlayer = (teamId, playerId) => {
    let asgn = { ...data.assignments };
    for (const [pid, arr] of Object.entries(asgn)) asgn[pid] = arr.filter(a => a.playerId !== playerId);
    save({ ...data, assignments: asgn,
      teams: { ...data.teams, [teamId]: { ...data.teams[teamId], players: data.teams[teamId].players.filter(p => p.id !== playerId) }}});
  };

  // Bulk-add players from a newline/comma-separated list
  // Format: "Name" or "#Nr Name" or "Nr Name" (number optional)
  const bulkAddPlayers = () => {
    const lines = bulkInput
      .split(/[\n,]/)
      .map(l => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const newPlayers = lines.map(line => {
      // Try to parse optional leading number
      const m = line.match(/^#?(\d{1,2})\s+(.+)$/);
      if (m) return { id: `pl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, name: m[2].trim(), number: m[1], active: true };
      return { id: `pl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, name: line, number: '', active: true };
    });
    save({ ...data, teams: { ...data.teams, [bulkTeam]: {
      ...data.teams[bulkTeam],
      players: [...data.teams[bulkTeam].players, ...newPlayers],
    }}});
    setBulkInput('');
    setShowBulk(false);
  };

  const startSub   = (tid, outId) => setSubState({ teamId: tid, outId });
  const completeSub = (inId) => {
    if (!subState) return;
    const { teamId, outId } = subState;
    let asgn = { ...data.assignments };
    for (const [pid, arr] of Object.entries(asgn)) asgn[pid] = arr.filter(a => a.playerId !== outId);
    save({ ...data, assignments: asgn,
      teams: { ...data.teams, [teamId]: { ...data.teams[teamId],
        players: data.teams[teamId].players.map(p =>
          p.id === outId ? { ...p, active: false } : p.id === inId ? { ...p, active: true } : p) }}});
    setSubState(null);
  };

  // ════════════════ AUSLOSUNG ═══════════════════════════════════════════════
  const drawOneFor = (participantId) => {
    const taken    = takenIds(participantId);
    const mineMine = new Set((data.assignments[participantId] || []).map(a => a.playerId));
    const pool     = allActivePlayers().filter(p => !taken.has(p.id) && !mineMine.has(p.id));
    if (!pool.length) { toast.error('Keine freien aktiven Spieler mehr!'); return; }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const entry  = { playerId: picked.id, playerName: picked.name, playerNumber: picked.number,
                     teamId: picked.teamId, teamName: picked.teamName, teamColor: picked.teamColor,
                     assignedAt: new Date().toISOString() };
    save({ ...data, assignments: { ...data.assignments, [participantId]: [...(data.assignments[participantId] || []), entry] } });
  };

  const removeFromParticipant = (pId, playerId) =>
    save({ ...data, assignments: { ...data.assignments, [pId]: (data.assignments[pId] || []).filter(a => a.playerId !== playerId) } });

  const clearParticipant = (pId) =>
    save({ ...data, assignments: { ...data.assignments, [pId]: [] } });

  const drawAll = () => {
    const active = allActivePlayers().sort(() => Math.random() - 0.5);
    const newA = {};
    data.participants.forEach((p, i) => {
      newA[p.id] = active[i] ? [{ playerId: active[i].id, playerName: active[i].name, playerNumber: active[i].number,
        teamId: active[i].teamId, teamName: active[i].teamName, teamColor: active[i].teamColor, assignedAt: new Date().toISOString() }] : [];
    });
    save({ ...data, assignments: newA });
  };

  // ════════════════ GAME ════════════════════════════════════════════════════
  const startGame = () =>
    save({ ...data, currentGame: { id: `g_${Date.now()}`, active: true, startedAt: new Date().toISOString(), mentions: {}, events: [] } });

  // Nur das laufende Spiel zuruecksetzen, Aufstellung und Auslosung bleiben.
  const newGame = () => {
    if (!window.confirm('Laufendes Spiel zurücksetzen und neu starten?\n(Aufstellungen & Auslosung bleiben erhalten)')) return;
    save({ ...data, currentGame: { id: null, active: false, startedAt: null, mentions: {}, events: [] } });
  };

  // Alles zuruecksetzen, auch Aufstellung und Auslosung.
  const fullReset = () => {
    if (!window.confirm('ALLES zurücksetzen? (Spieler, Teilnehmer, Statistik – alles weg!)')) return;
    save(mkInitial());
    setSection('setup');
  };

  // ════ KEY CHANGE: shot detection is participant-level (total mentions) ════
  const addMention = (participantId, playerId, playerName, teamName) => {
    const prevForPlayer = data.currentGame.mentions[playerId] || 0;
    const nextForPlayer = prevForPlayer + 1;

    // Total for this participant BEFORE and AFTER this click
    const assigned     = data.assignments[participantId] || [];
    const totalBefore  = assigned.reduce((s, a) => s + (data.currentGame.mentions[a.playerId] || 0), 0);
    const totalAfter   = totalBefore + 1;

    const shotsBefore  = Math.floor(totalBefore / data.settings.mentionsPerShot);
    const shotsAfter   = Math.floor(totalAfter  / data.settings.mentionsPerShot);
    const shot         = shotsAfter > shotsBefore;

    if (shot) {
      setShotFlash(s => new Set([...s, participantId]));
      setTimeout(() => setShotFlash(s => { const n = new Set(s); n.delete(participantId); return n; }), 2200);
      // Haptic feedback on supported devices
      if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 200]);
    } else {
      // Light tap for normal mention
      if (navigator.vibrate) navigator.vibrate(30);
    }

    const event = {
      id: `e_${Date.now()}`, participantId,
      participantName: data.participants.find(p => p.id === participantId)?.name || '',
      playerId, playerName, teamName,
      mentionCountPlayer: nextForPlayer,
      mentionCountTotal:  totalAfter,
      shotTriggered: shot,
      timestamp: new Date().toISOString(),
    };

    save({ ...data, currentGame: {
      ...data.currentGame,
      mentions: { ...data.currentGame.mentions, [playerId]: nextForPlayer },
      events:   [...data.currentGame.events, event],
    }});
  };

  const undoMention = () => {
    const evts = [...data.currentGame.events]; if (!evts.length) return;
    const last = evts.pop();
    const prev = Math.max(0, (data.currentGame.mentions[last.playerId] || 1) - 1);
    save({ ...data, currentGame: { ...data.currentGame, mentions: { ...data.currentGame.mentions, [last.playerId]: prev }, events: evts } });
  };

  const endGame = () => {
    if (!data.currentGame.active) return;
    const summary = data.participants.map(p => {
      const assigned     = data.assignments[p.id] || [];
      const totalMentions = assigned.reduce((s, a) => s + (data.currentGame.mentions[a.playerId] || 0), 0);
      const totalShots   = Math.floor(totalMentions / data.settings.mentionsPerShot);
      return {
        participantId: p.id, participantName: p.name, colorIndex: p.colorIndex,
        players: assigned.map(a => ({ ...a, mentions: data.currentGame.mentions[a.playerId] || 0 })),
        totalMentions, totalShots,
      };
    });
    const finished = { ...data.currentGame, active: false, endedAt: new Date().toISOString(),
      assignments: { ...data.assignments }, settings: { ...data.settings }, summary };
    save({ ...data, games: [...data.games, finished],
      currentGame: { id: null, active: false, startedAt: null, mentions: {}, events: [] } });
    setSection('endergebnis');
  };

  // ─────────────────────────────────────────────────────────────────────────
  const navItems = [
    { id:'setup',       label:'Regeln',      icon:'settings' },
    { id:'aufstellung', label:'Aufstellung', icon:'clipboard' },
    { id:'auslosung',   label:'Auslosung',   icon:'target' },
    { id:'counter',     label:'Zähler',     icon:'bell',
      abzeichen: data.currentGame.active ? <span className="w-1.5 h-1.5 rounded-full bg-system-green status-ping" /> : null },
    { id:'endergebnis', label:'Ergebnis',    icon:'trophy' },
  ];

  // ════════════════ RENDER ══════════════════════════════════════════════════
  return (
    <div className="p-4 pb-28 mobile-safe-bottom">

      {/* Active-game shots indicator (kept — live status) */}
      {data.currentGame.active && (
        <div className="flex justify-end mb-3">
          <div className="flex items-center gap-1 bg-system-green/15 text-system-green px-2.5 py-1.5 rounded-full text-xs font-bold border border-system-green/45">
            <span className="w-1.5 h-1.5 rounded-full bg-system-green status-ping" />
            {totalShotsAll()} <Icon name="glass" size={15} strokeWidth={2.2} />
          </div>
        </div>
      )}

      {/* ── Game-active banner (shown on non-counter sections) ─────────────── */}
      {data.currentGame.active && section !== 'counter' && (
        <button
          onClick={() => setSection('counter')}
          className="w-full mb-4 flex items-center gap-2.5 bg-system-green hover:bg-system-green active:scale-[0.99] text-white px-4 py-2.5 rounded-2xl shadow-md transition-all"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-bg-elevated animate-pulse flex-shrink-0" />
          <span className="font-bold text-sm flex-1 text-left">Spiel läuft – {fmtElapsed(elapsed)}</span>
          <span className="text-sm font-black">{totalShotsAll()} <Icon name="glass" size={15} strokeWidth={2.2} /></span>
          <span className="text-white/80 text-xs">→ Zähler</span>
        </button>
      )}

      {/* ── Sub-nav ────────────────────────────────────────────────────────── */}
      <HorizontalNavigation kompakt views={navItems} selectedView={section} onViewChange={setSection} />

      {/* ══════════════════════════════════════════════════════════════════════
          SETUP
      ══════════════════════════════════════════════════════════════════════ */}
      {section === 'setup' && (
        <Vorbereitung
          setMPS={setMPS} data={data} newPName={newPName} setNewPName={setNewPName} addParticipant={addParticipant}
          editingP={editingP} setEditingP={setEditingP} confirmRenameP={confirmRenameP} delParticipant={delParticipant}
          activePCount={activePCount} fullReset={fullReset} />
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          AUFSTELLUNG
      ══════════════════════════════════════════════════════════════════════ */}
      {section === 'aufstellung' && (
        <Aufstellung
          subState={subState} setSubState={setSubState} setShowBulk={setShowBulk} showBulk={showBulk}
          data={data} setBulkTeam={setBulkTeam} bulkTeam={bulkTeam} bulkInput={bulkInput} setBulkInput={setBulkInput}
          bulkAddPlayers={bulkAddPlayers} setNewPl={setNewPl} newPl={newPl} addPlayer={addPlayer}
          setTeamField={setTeamField} editingPl={editingPl} setEditingPl={setEditingPl} saveEditPl={saveEditPl}
          completeSub={completeSub} startSub={startSub} toggleActive={toggleActive} removePlayer={removePlayer} />
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          AUSLOSUNG
      ══════════════════════════════════════════════════════════════════════ */}
      {section === 'auslosung' && (
        <Auslosung
          allActivePlayers={allActivePlayers} takenIds={takenIds} drawAll={drawAll} data={data}
          removeFromParticipant={removeFromParticipant} drawOneFor={drawOneFor} clearParticipant={clearParticipant} />
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          COUNTER
      ══════════════════════════════════════════════════════════════════════ */}
      {section === 'counter' && (
        <Zaehler
          data={data} startGame={startGame} fmtElapsed={fmtElapsed} elapsed={elapsed} totalShotsAll={totalShotsAll}
          setShowOverview={setShowOverview} showOverview={showOverview} mentionsFor={mentionsFor}
          shotsFor={shotsFor} nextShotIn={nextShotIn} shotFlash={shotFlash} addMention={addMention}
          undoMention={undoMention} newGame={newGame} endGame={endGame} />
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          ENDERGEBNIS
      ══════════════════════════════════════════════════════════════════════ */}
      {section === 'endergebnis' && (
        <Endergebnis lastGame={lastGame} data={data} setSection={setSection} />
      )}
    </div>
  );
}
