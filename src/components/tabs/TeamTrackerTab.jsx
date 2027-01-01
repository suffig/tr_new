import { useState, useMemo, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import Icon from '../icons/Icon';
import TeamAnlegen from './teams/TeamAnlegen';
import { Sterne } from './teams/Sterne';
import { fmtSterne as fmtRating, STERNE_STUFEN as RATING_TIERS } from '../../utils/fc26Catalog';
import { useKatalog } from '../../hooks/useKatalog';
import { STERNE_PERSON_KEY, addSterneEintrag } from '../../utils/sterneCounter';
import {
  loadPulls, countsInWindow, addPull, removeLatestPull, clearPerson,
  windowStart, TIME_WINDOWS,
  fetchPullsFromDB, replacePulls, pushLocalPullsToDB, onSyncError,
} from '../../utils/teamCollection';
import { StatsView } from './teams/Auswertung';
import { MILESTONE_LABELS, computeMilestones, countsTotal, relTime } from './teams/meilensteine';
import { ACCENT, PEOPLE } from './teams/personen';
import { SpielduellModal } from './teams/SpielduellModal';

const DUELL_ENTWURF_KEY = 'fusta_duell_entwurf_v1';
function ladeDuellEntwurf() {
  try {
    const d = JSON.parse(localStorage.getItem(DUELL_ENTWURF_KEY) || 'null');
    return d && d.teams ? d : null;
  } catch { return null; }
}

export default function TeamTrackerTab() {
  const [pulls, setPulls] = useState(loadPulls);
  // 'laden' | 'ok' | 'offline' | 'fehler' | 'lokal-mehr'
  const [dbStatus, setDbStatus] = useState('laden');
  const [uebertrage, setUebertrage] = useState(false);

  // Sammlung beim Öffnen aus der Datenbank holen. Der localStorage ist nur noch
  // Offline-Zwischenspeicher — vorher war die DB reines Schreibziel, wodurch ein
  // geleerter Speicher wie Datenverlust aussah.
  useEffect(() => {
    let abgebrochen = false;
    (async () => {
      const res = await fetchPullsFromDB();
      if (abgebrochen) return;
      if (res.offline) { setDbStatus('offline'); return; }
      if (!res.ok) { setDbStatus('fehler'); return; }

      // Weniger in der DB als lokal? Dann NICHT überschreiben — sonst wären
      // Ziehungen weg, die nie synchronisiert wurden. Stattdessen anbieten,
      // sie zu übertragen.
      const lokal = loadPulls();
      if (res.pulls.length < lokal.length) { setDbStatus('lokal-mehr'); return; }

      setPulls(replacePulls(res.pulls));
      setDbStatus('ok');
    })();
    return () => { abgebrochen = true; };
  }, []);

  // Fehlgeschlagene Schreibvorgänge sichtbar machen statt still zu verschlucken.
  useEffect(() => {
    onSyncError((aktion) => {
      toast.error(`${aktion} wurde nur lokal gespeichert — keine Verbindung zur Datenbank.`, { duration: 5000 });
      setDbStatus('fehler');
    });
    return () => onSyncError(null);
  }, []);

  const lokaleDatenUebertragen = async () => {
    setUebertrage(true);
    const res = await pushLocalPullsToDB(loadPulls());
    setUebertrage(false);
    if (!res.ok) {
      toast.error('Übertragung fehlgeschlagen — es wurde nichts verändert.');
      return;
    }
    toast.success(`${res.uebertragen} Ziehung${res.uebertragen === 1 ? '' : 'en'} in die Datenbank übertragen.`);
    const neu = await fetchPullsFromDB();
    if (neu.ok) { setPulls(replacePulls(neu.pulls)); setDbStatus('ok'); }
  };

  // ── Duell-Entwurf ──────────────────────────────────────────────────────────
  // Ein angefangenes Duell überlebt Tabwechsel und App-Neustart. Bewusst nur
  // EIN Entwurf (anders als bei den Spiel-Entwürfen im Admin-Bereich): es ist
  // immer höchstens ein Duell gleichzeitig offen.
  // Nur schreiben, KEIN React-State: das ruft der Aufräum-Effekt des Modals.
  // React führt Effekte im StrictMode doppelt aus (mount → cleanup → mount) —
  // würde hier setDuellOffen(false) stehen, schlösse sich das Modal sofort
  // nach dem Öffnen wieder, sobald ein Entwurf geladen ist.
  const entwurfNurSchreiben = ({ teams, sieger }) => {
    const daten = { teams, sieger, savedAt: new Date().toISOString() };
    try { localStorage.setItem(DUELL_ENTWURF_KEY, JSON.stringify(daten)); } catch { /* ignore quota */ }
  };

  // Bewusstes Speichern über den Knopf: schreiben, schließen, Rückmeldung.
  const entwurfSpeichern = ({ teams, sieger }) => {
    const daten = { teams, sieger, savedAt: new Date().toISOString() };
    try { localStorage.setItem(DUELL_ENTWURF_KEY, JSON.stringify(daten)); } catch { /* ignore quota */ }
    setDuellEntwurf(daten);
    setDuellOffen(false);
    toast.success('Duell als Entwurf gespeichert');
  };

  const entwurfVerwerfen = () => {
    try { localStorage.removeItem(DUELL_ENTWURF_KEY); } catch { /* ignore */ }
    setDuellEntwurf(null);
    setDuellOffen(false);
  };

  // Spielduell abschließen: beide Ziehungen zählen für die Sammlung, der Sieger
  // bekommt zusätzlich die Handicap-Gutschrift (6 − Sterne) im Sterne-Zähler.
  const duellEintragen = ({ teams, sieger }) => {
    // Bewusst außerhalb eines State-Updaters — addPull schreibt in localStorage
    // und in die Datenbank (siehe Kommentar bei change()).
    let next = addPull(pulls, 'alexander', teams.alexander);
    next = addPull(next, 'philip', teams.philip);
    setPulls(next);

    const siegerName = PEOPLE.find((p) => p.id === sieger)?.name || sieger;
    const siegerTeam = teams[sieger];
    let gutschrift = 0;
    if (siegerTeam?.rating != null) {
      const res = addSterneEintrag({
        person: sieger,
        stars: siegerTeam.rating,
        info: `Spielduell: ${teams.alexander.name} vs. ${teams.philip.name}`,
        // Beide Seiten mitschreiben — der Sterne-Eintrag allein kennt nur das
        // Siegerteam, fuer den Staerkevergleich braucht die Duell-Bilanz auch
        // das Rating des Verlierers.
        duell: {
          sieger: STERNE_PERSON_KEY[sieger] || sieger,
          verlierer: sieger === 'alexander' ? 'philip' : 'alex',
          teams: {
            alex: { name: teams.alexander.name, rating: teams.alexander.rating ?? null },
            philip: { name: teams.philip.name, rating: teams.philip.rating ?? null },
          },
        },
      });
      gutschrift = res.gained;
    }
    try { localStorage.removeItem(DUELL_ENTWURF_KEY); } catch { /* ignore */ }
    setDuellEntwurf(null);
    setDuellOffen(false);
    toast.success(
      gutschrift > 0
        ? `${siegerName} gewinnt — +${fmtRating(gutschrift)} Sterne im Zähler`
        : `${siegerName} gewinnt — Ziehungen erfasst (kein Rating, keine Sterne)`,
      { duration: 4500 }
    );
  };

  const [person, setPerson] = useState(() => { try { return localStorage.getItem('fusta_teams_person') || 'alexander'; } catch { return 'alexander'; } });
  const [windowId, setWindowId] = useState(() => { try { return localStorage.getItem('fusta_teams_window') || 'all'; } catch { return 'all'; } });
  useEffect(() => { try { localStorage.setItem('fusta_teams_person', person); } catch { /* ignore */ } }, [person]);
  useEffect(() => { try { localStorage.setItem('fusta_teams_window', windowId); } catch { /* ignore */ } }, [windowId]);
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);
  const [duellOffen, setDuellOffen] = useState(false);
  const [duellEntwurf, setDuellEntwurf] = useState(ladeDuellEntwurf);
  const [ratingFilter, setRatingFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all'); // all | clubs | national | women
  const [openTier, setOpenTier] = useState(5);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Beim Wechsel zwischen den Personen nur die Suche leeren — NICHT
  // fokussieren.
  //
  // Vorher sprang der Fokus ins Suchfeld, und am Handy fuhr damit sofort die
  // Tastatur hoch: sie verdeckt die halbe Liste, bevor man ueberhaupt etwas
  // sucht. Das war sinnvoll, als der Team-Bereich zum Eintragen gedacht war —
  // inzwischen laeuft fast alles ueber das Duell, und hier wird eher
  // nachgeschaut als getippt. Wer suchen will, tippt ins Feld.
  useEffect(() => { setSearch(''); }, [person]);


  const isStats = person === 'stats';
  const current = PEOPLE.find((p) => p.id === person) || PEOPLE[0];
  const accent = ACCENT[current.accent];
  const sinceTs = windowStart(windowId);

  const catalog = useKatalog();

  const teamByName = useMemo(() => {
    const m = new Map();
    catalog.forEach((t) => m.set(t.name, t));
    return m;
  }, [catalog]);

  // Jede Ziehung haelt die Sternewertung fest, mit der sie erfasst wurde. Wird
  // ein Team im Katalog umbenannt oder geloescht, findet teamByName nichts mehr
  // — ohne diesen Rueckfall verschwinden die betroffenen Ziehungen lautlos aus
  // ⌀ Rating, Verteilung und Bestes/Schwaechstes, obwohl sie unter "Bekommen"
  // weiter mitzaehlen. Der Katalog behaelt Vorrang, damit spaetere Korrekturen
  // einer Wertung wirken.
  const ratingAusZiehung = useMemo(() => {
    const m = new Map();
    for (const e of pulls) {
      if (Number.isFinite(Number(e.rating))) m.set(e.team, Number(e.rating));
    }
    return m;
  }, [pulls]);
  const ratingVon = (name) => {
    const t = teamByName.get(name);
    if (t) return t.rating;
    const r = ratingAusZiehung.get(name);
    return r == null ? null : r;
  };

  const counts = useMemo(() => countsInWindow(pulls, current.id, sinceTs), [pulls, current.id, sinceTs]);

  const change = (teamName, delta) => {
    const team = teamByName.get(teamName);
    if (!team) return;
    if (delta > 0) {
      // Detect newly unlocked milestones and celebrate them
      const before = computeMilestones(pulls, catalog, current.id);
      const after = computeMilestones([...pulls, { person: current.id, team: team.name }], catalog, current.id);
      for (const k of Object.keys(after)) {
        if (after[k] && !before[k]) toast.success(`${current.name}: ${MILESTONE_LABELS[k]}`, { duration: 4000 });
      }
    }
    // Bewusst AUSSERHALB des State-Updaters: addPull/removeLatestPull schreiben
    // in localStorage und in die Datenbank. React ruft Updater im StrictMode
    // doppelt auf — als Updater haette jeder Klick zwei DB-Zeilen erzeugt.
    setPulls(delta > 0
      ? addPull(pulls, current.id, team)
      : removeLatestPull(pulls, current.id, teamName, sinceTs));
  };

  // Rich stats for a person within the current window
  const statsFor = (pid) => {
    const c = countsInWindow(pulls, pid, sinceTs);
    let totalPulls = 0, unique = 0, ratingSum = 0, ratingWeight = 0, nationals = 0;
    let best = null, worst = null, mostTeam = null, mostCount = 0;
    const dist = {};
    for (const [name, cnt] of Object.entries(c)) {
      if (!cnt) continue;
      unique += 1; totalPulls += cnt;
      const t = teamByName.get(name);
      const rating = ratingVon(name);
      if (rating != null) {
        ratingSum += rating * cnt; ratingWeight += cnt;
        dist[rating] = (dist[rating] || 0) + cnt;
        if (!best || rating > best.rating) best = { name, rating };
        if (!worst || rating < worst.rating) worst = { name, rating };
      } else if (t) {
        // Im Katalog, aber ohne Wertung → Nationalmannschaft.
        nationals += cnt;
      }
      if (cnt > mostCount) { mostCount = cnt; mostTeam = name; }
    }
    // last pull in window
    let last = null;
    for (const e of pulls) {
      if (e.person !== pid) continue;
      if (sinceTs && new Date(e.ts).getTime() < sinceTs) continue;
      if (!last || new Date(e.ts) > new Date(last.ts)) last = e;
    }
    return { totalPulls, unique, avgRating: ratingWeight ? ratingSum / ratingWeight : null, ratedTotal: ratingWeight, nationals, best, worst, mostTeam, mostCount, dist, last };
  };

  const curStats = useMemo(() => statsFor(current.id), [pulls, current.id, sinceTs]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = search.trim().toLowerCase();
  const filterActive = !!q || ratingFilter !== 'all' || typeFilter !== 'all';
  const matchesFilter = (t) => {
    if (q && !t.name.toLowerCase().includes(q)) return false;
    if (typeFilter === 'clubs' && t.national) return false;
    if (typeFilter === 'national' && !t.national) return false;
    if (typeFilter === 'women' && !t.women) return false;
    if (ratingFilter === 'none') return t.rating == null;
    if (ratingFilter !== 'all' && t.rating !== ratingFilter) return false;
    return true;
  };
  const flatFiltered = useMemo(() => (filterActive ? catalog.filter(matchesFilter) : []), [q, ratingFilter, typeFilter, catalog]); // eslint-disable-line react-hooks/exhaustive-deps

  const teamsByTier = useMemo(() => {
    const groups = {}; RATING_TIERS.forEach((r) => { groups[r] = []; }); groups.none = [];
    catalog.forEach((t) => { const key = t.rating == null ? 'none' : t.rating; (groups[key] || (groups[key] = [])).push(t); });
    return groups;
  }, [catalog]);

  const renderTeamRow = (t) => {
    const cnt = counts[t.name] || 0;
    return (
      <div key={t.name} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl ${cnt > 0 ? accent.chip : 'bg-bg-tertiary'}`}>
        {/* flex-1: ohne das bekam der Namensblock nur seine Mindestbreite und
            "England (Frauen)" wurde auf 67px zusammengeschnitten, obwohl neben
            dem Zaehler ueber 150px frei waren. */}
        <div className="min-w-0 flex-1">
          {/* Der Name bekommt die Zeile allein. Das "National"-Chip stand hier
              daneben und war 71px breit — von den 144px blieben dem Namen 67,
              also wurde "England (Frauen)" mitten im Wort gekappt. Unten neben
              den Sternen ist Platz, und die Zeile bleibt ruhiger. */}
          <div className={`text-sm font-medium truncate ${cnt > 0 ? '' : 'text-text-primary'}`}>{t.name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <Sterne rating={t.rating} national={t.national} />
            {t.national && (
              <span className="flex-shrink-0 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-system-blue/12 text-system-blue">National</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={() => change(t.name, -1)} disabled={cnt === 0} aria-label={`${t.name} verringern`}
            className="w-8 h-8 rounded-lg bg-bg-secondary border border-border-light text-text-secondary flex items-center justify-center text-lg font-semibold disabled:opacity-40">−</button>
          <span className="w-6 text-center font-bold tabular-nums text-text-primary">{cnt}</span>
          <button onClick={() => change(t.name, 1)} aria-label={`${t.name} bekommen`}
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg font-semibold ${accent.pill}`}>+</button>
        </div>
      </div>
    );
  };

  const WindowFilter = () => (
    <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl mb-4">
      {TIME_WINDOWS.map((w) => (
        <button key={w.id} onClick={() => setWindowId(w.id)}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${windowId === w.id ? 'bg-bg-secondary shadow-sm text-text-primary' : 'text-text-tertiary'}`}>
          {w.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="p-4 pb-28 mobile-safe-bottom">

      {/* Speicher-Status: nur melden, wenn etwas NICHT in der Datenbank steht */}
      {dbStatus === 'lokal-mehr' && (
        <div className="mb-4 rounded-xl border border-system-orange/30 bg-system-orange/10 p-3">
          <div className="flex items-start gap-2">
            <Icon name="warning" size={16} strokeWidth={2.2} className="text-system-orange flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-footnote text-text-primary">
                Auf diesem Gerät liegen mehr Ziehungen als in der Datenbank. Sie wurden
                bisher nur lokal gespeichert und sind für den anderen nicht sichtbar.
              </p>
              <button
                onClick={lokaleDatenUebertragen}
                disabled={uebertrage}
                className="btn-primary btn-sm mt-2 disabled:opacity-60"
              >
                {uebertrage ? 'Wird übertragen …' : 'In die Datenbank übertragen'}
              </button>
            </div>
          </div>
        </div>
      )}
      {dbStatus === 'fehler' && (
        <div className="mb-4 rounded-xl border border-system-red/20 bg-system-red/10 p-3 flex items-start gap-2">
          <Icon name="warning" size={16} strokeWidth={2.2} className="text-system-red flex-shrink-0 mt-0.5" />
          <p className="text-footnote text-text-primary min-w-0">
            Keine Verbindung zur Datenbank — angezeigt wird der zuletzt auf diesem Gerät
            gespeicherte Stand. Änderungen werden erst übernommen, wenn die Verbindung steht.
          </p>
        </div>
      )}

      {/* Mode segmented control */}
      <div className="flex gap-1 p-1 bg-bg-tertiary rounded-2xl mb-4 overflow-x-auto scrollbar-hide">
        {PEOPLE.map((p) => {
          const a = ACCENT[p.accent];
          const active = person === p.id;
          const total = countsTotal(pulls, p.id, sinceTs);
          return (
            <button key={p.id} onClick={() => setPerson(p.id)}
              className={`flex-1 min-w-[92px] flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all min-h-[44px] ${active ? `bg-bg-secondary shadow-sm ${a.text}` : 'text-text-tertiary hover:text-text-secondary'}`}>
              <span className={`w-2.5 h-2.5 rounded-full ${a.bar}`} />
              {p.name}
              <span className="text-xs font-medium opacity-70">{total}</span>
            </button>
          );
        })}
        <button onClick={() => setPerson('stats')}
          className={`flex-1 min-w-[80px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold transition-all min-h-[44px] ${isStats ? 'bg-bg-secondary shadow-sm text-system-purple' : 'text-text-tertiary hover:text-text-secondary'}`}>
          <Icon name="chart" size={16} strokeWidth={2.1} />
          Statistik
        </button>
      </div>

      <WindowFilter />

      {isStats ? (
        <StatsView people={PEOPLE} statsFor={statsFor} pulls={pulls} catalog={catalog} sinceTs={sinceTs} windowLabel={TIME_WINDOWS.find((w) => w.id === windowId)?.label} />
      ) : (
        <>
          {/* Person summary */}
          <div className="modern-card mb-4">
            <div className="flex items-center gap-3 mb-3">
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent.chip}`}>
                <Icon name="trophy" size={20} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <div className="font-semibold text-text-primary leading-tight">{current.name}</div>
                <div className="text-xs text-text-muted">Sammlung · {TIME_WINDOWS.find((w) => w.id === windowId)?.label}</div>
              </div>
              {countsTotal(pulls, current.id, 0) > 0 && (
                <button onClick={() => { if (window.confirm(`Komplette Sammlung von ${current.name} löschen?`)) setPulls(clearPerson(pulls, current.id)); }}
                  className="ml-auto text-xs font-medium text-text-tertiary hover:text-system-red px-2 py-1">Zurücksetzen</button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-bg-tertiary rounded-xl p-3 text-center">
                <div className={`text-lg font-bold ${accent.text}`}>{curStats.totalPulls}</div>
                <div className="text-[11px] text-text-tertiary">Bekommen</div>
              </div>
              <div className="bg-bg-tertiary rounded-xl p-3 text-center">
                <div className="text-lg font-bold text-text-primary">{curStats.unique}</div>
                <div className="text-[11px] text-text-tertiary">Teams</div>
              </div>
              <div className="bg-bg-tertiary rounded-xl p-3 text-center">
                <div className="text-lg font-bold text-system-yellow inline-flex items-center gap-1">
                  <Icon name="starFilled" size={14} strokeWidth={0} />{curStats.avgRating ? fmtRating(curStats.avgRating) : '—'}
                </div>
                <div className="text-[11px] text-text-tertiary">⌀ Rating</div>
              </div>
            </div>
            {curStats.last && (
              <div className="mt-3 text-xs text-text-muted flex items-center gap-1.5">
                <Icon name="clock" size={13} strokeWidth={2} className="text-text-tertiary" />
                Zuletzt: <span className="font-medium text-text-secondary">{curStats.last.team}</span> · {relTime(curStats.last.ts)}
              </div>
            )}
          </div>

          {/* Star distribution + extended stats (respects the active time window;
              dims non-matching tiers when a rating filter is set) */}
          {curStats.totalPulls > 0 && (() => {
            const maxVal = Math.max(1, ...Object.values(curStats.dist), curStats.nationals);
            const denom = curStats.ratedTotal || 1;
            return (
              <div className="modern-card mb-3">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="karten-titel inline-flex items-center gap-2">
                    <Icon name="starFilled" size={15} strokeWidth={0} className="text-system-yellow" />Sterne-Verteilung
                  </h3>
                  <span className="text-[11px] text-text-tertiary">
                    {TIME_WINDOWS.find((w) => w.id === windowId)?.label}{ratingFilter !== 'all' ? ' · gefiltert' : ''}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {RATING_TIERS.filter((r) => curStats.dist[r]).map((r) => {
                    const val = curStats.dist[r];
                    const dim = ratingFilter !== 'all' && ratingFilter !== r ? 'opacity-40' : '';
                    return (
                      <div key={r} className={`flex items-center gap-2 ${dim}`}>
                        <span className="w-12 inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary tabular-nums">
                          <Icon name="starFilled" size={11} strokeWidth={0} className="text-system-yellow" />{fmtRating(r)}
                        </span>
                        <div className="flex-1 h-2.5 rounded-full bg-bg-tertiary overflow-hidden">
                          <div className={`h-full ${accent.bar}`} style={{ width: `${(val / maxVal) * 100}%` }} />
                        </div>
                        <span className="w-16 text-right text-[11px] text-text-tertiary tabular-nums">{val} · {Math.round((val / denom) * 100)}%</span>
                      </div>
                    );
                  })}
                  {curStats.nationals > 0 && (
                    <div className={`flex items-center gap-2 ${ratingFilter !== 'all' && ratingFilter !== 'none' ? 'opacity-40' : ''}`}>
                      <span className="w-12 inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary">
                        <Icon name="trophy" size={11} strokeWidth={2} className="text-text-tertiary" />Nat.
                      </span>
                      <div className="flex-1 h-2.5 rounded-full bg-bg-tertiary overflow-hidden">
                        <div className="h-full bg-text-tertiary" style={{ width: `${(curStats.nationals / maxVal) * 100}%` }} />
                      </div>
                      <span className="w-16 text-right text-[11px] text-text-tertiary tabular-nums">{curStats.nationals}</span>
                    </div>
                  )}
                </div>

                {/* Extended stat chips */}
                <div className="mt-3 pt-3 border-t border-border-light flex flex-wrap gap-2">
                  {curStats.best && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-bg-tertiary text-xs">
                      <Icon name="trophy" size={12} strokeWidth={2} className="text-system-orange" />
                      <span className="text-text-tertiary">Bestes:</span><span className="font-semibold text-text-primary truncate max-w-[110px]">{curStats.best.name}</span>
                    </span>
                  )}
                  {curStats.mostTeam && curStats.mostCount > 1 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-bg-tertiary text-xs">
                      <span className="text-text-tertiary">Häufigste:</span><span className="font-semibold text-text-primary truncate max-w-[110px]">{curStats.mostTeam}</span><span className="text-text-tertiary">{curStats.mostCount}×</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Search + rating filter */}
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"><Icon name="search" size={18} strokeWidth={2} /></span>
              <input ref={searchRef} type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Team suchen…" autoComplete="off"
                className="w-full pl-11 pr-9 py-3 bg-bg-secondary border border-border-light rounded-xl text-sm text-text-primary placeholder-text-tertiary focus:outline-none" />
              {search && (
                <button type="button" onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                  aria-label="Suche leeren"
                  className="btn-compact absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-bg-tertiary text-text-tertiary flex items-center justify-center">
                  <Icon name="x" size={14} strokeWidth={2.4} />
                </button>
              )}
            </div>
            <button onClick={() => setDuellOffen(true)}
              aria-label={duellEntwurf ? 'Duell-Entwurf fortsetzen' : 'Spielduell eintragen'}
              className="relative flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-3 rounded-xl text-sm font-medium bg-system-orange/12 text-system-orange">
              <Icon name="zap" size={16} strokeWidth={2.2} />
              <span className="hidden min-[380px]:inline">{duellEntwurf ? 'Entwurf' : 'Duell'}</span>
              {duellEntwurf && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-system-orange" />}
            </button>
            <button onClick={() => setFiltersOpen((o) => !o)}
              aria-label="Teams filtern" aria-expanded={filtersOpen}
              className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-3 rounded-xl text-sm font-medium ${ratingFilter !== 'all' || typeFilter !== 'all' || filtersOpen ? 'bg-system-blue/12 text-system-blue' : 'bg-bg-tertiary text-text-secondary'}`}>
              <Icon name="filter" size={16} strokeWidth={2.2} />
              {(ratingFilter !== 'all' || typeFilter !== 'all') && <span className="w-1.5 h-1.5 rounded-full bg-system-blue" />}
            </button>
          </div>

          {duellOffen && (
            <SpielduellModal
              catalog={catalog}
              entwurf={duellEntwurf}
              onClose={() => setDuellOffen(false)}
              onConfirm={duellEintragen}
              onEntwurfSpeichern={entwurfSpeichern}
              onEntwurfSichern={entwurfNurSchreiben}
              onEntwurfVerwerfen={entwurfVerwerfen}
            />
          )}

          {filtersOpen && (
            <div className="modern-card mb-3 animate-mobile-slide-in space-y-3">
              <div>
                <div className="section-label mb-1.5">Typ</div>
                <div className="flex flex-wrap gap-2">
                  {[['all', 'Alle'], ['clubs', 'Vereine'], ['national', 'Nationalteams'], ['women', 'Frauen']].map(([id, label]) => (
                    <button key={id} onClick={() => setTypeFilter(id)} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${typeFilter === id ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div>
                <div className="section-label mb-1.5">Nach Rating filtern</div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setRatingFilter('all')} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${ratingFilter === 'all' ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>Alle</button>
                  {RATING_TIERS.map((r) => (
                    <button key={r} onClick={() => setRatingFilter(r)} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium ${ratingFilter === r ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>
                      <Icon name="starFilled" size={11} strokeWidth={0} className={ratingFilter === r ? '' : 'text-system-yellow'} />{fmtRating(r)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {filterActive ? (
            <div className="space-y-1.5">
              <div className="text-xs text-text-tertiary px-1">{flatFiltered.length} Teams</div>
              {flatFiltered.map(renderTeamRow)}
              {flatFiltered.length === 0 && (
                <div className="modern-card text-center py-8">
                  <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center"><Icon name="search" size={28} strokeWidth={1.6} /></div>
                  <p className="text-text-muted text-sm">Kein Team gefunden.</p>
                </div>
              )}

              {!!q && <TeamAnlegen name={search} katalog={catalog} onAngelegt={() => setSearch('')} />}
            </div>
          ) : (
            <div className="space-y-2">
              {[...RATING_TIERS, 'none'].map((tier) => {
                const list = teamsByTier[tier] || [];
                if (list.length === 0) return null;
                const isOpen = openTier === tier;
                const owned = list.reduce((s, t) => s + (counts[t.name] ? 1 : 0), 0);
                const label = tier === 'none' ? 'Nationalmannschaften' : `${fmtRating(tier)} Sterne`;
                return (
                  <div key={tier} className="modern-card p-0 overflow-hidden">
                    <button onClick={() => setOpenTier(isOpen ? null : tier)} className="w-full flex items-center gap-3 p-4 text-left">
                      {tier === 'none'
                        ? <Icon name="trophy" size={18} strokeWidth={2} className="text-text-tertiary flex-shrink-0" />
                        : <span className="flex items-center gap-0.5 flex-shrink-0"><Icon name="starFilled" size={15} strokeWidth={0} className="text-system-yellow" /></span>}
                      <span className="flex-1 min-w-0">
                        <span className="font-semibold text-text-primary text-sm">{label}</span>
                        <span className="block text-[11px] text-text-tertiary">{owned > 0 ? `${owned} bekommen · ` : ''}{list.length} Teams</span>
                      </span>
                      <span className={`text-text-tertiary transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}><Icon name="chevronRight" size={18} strokeWidth={2.2} /></span>
                    </button>
                    {isOpen && <div className="px-3 pb-3 space-y-1.5">{list.map(renderTeamRow)}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

