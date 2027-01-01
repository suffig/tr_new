import Icon from './icons/Icon';
import { getTeamDisplay } from '../constants/teams';
import { useState, useEffect, useCallback } from 'react';
import { useSupabaseQuery } from '../hooks/useSupabase';
import { useIchBin } from '../hooks/useIchBin';
import { ladeZuletzt, leereZuletzt, merkeZuletzt } from '../utils/zuletztGesucht';

import useModal from '../hooks/useModal';
/**
 * `sofortOffen` wird gesetzt, wenn die Suche von aussen geoeffnet wird (Knopf
 * im Kopfbereich oder Strg+K). Ohne das startet die Komponente geschlossen
 * und zeigt nur ihren eigenen Ausloeser — wer sie von aussen einblendet,
 * bekommt dann einen Knopf statt der Suche.
 */
export default function GlobalSearch({ onNavigate, onClose, sofortOffen = false }) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(sofortOffen);

  // Nur die Scroll-Sperre — die fehlte hier, der Hintergrund lief beim
  // Blaettern durch die Treffer mit. Escape behandelt diese Komponente selbst,
  // zusammen mit Pfeiltasten und Enter; deshalb `null` als Rueckruf, damit das
  // Schliessen nicht ein zweites Mal ausgeloest wird.
  useModal(null, isOpen);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');

  // skipFifaFilter: die Suche geht ueber ALLE Saisons. Genau das ist ihr Zweck
  // — sonst muesste man erst die Saison umstellen und dann suchen, und wer
  // einen Spieler von vor drei Jahren sucht, weiss die Saison ja gerade nicht.
  const alle = { skipFifaFilter: true };
  const { data: players } = useSupabaseQuery('players', '*', alle);
  const { data: matches } = useSupabaseQuery('matches', '*', { ...alle, order: { column: 'date', ascending: false } });
  const { data: bans } = useSupabaseQuery('bans', '*', alle);
  const { data: transactions } = useSupabaseQuery('transactions', '*', { ...alle, order: { column: 'date', ascending: false } });
  const { data: biere } = useSupabaseQuery('bier_katalog', '*', alle);

  const allResults = getSearchResults(query, { players, matches, bans, transactions, biere });
  const { darfEintragen } = useIchBin();
  const [zuletzt, setZuletzt] = useState(ladeZuletzt);
  // Ohne Suchwort: was man zuletzt geoeffnet hat und die haeufigsten Ziele.
  const leer = query.trim().length < 2;
  const schnell = leer ? schnellziele({ matches, bans, darfEintragen }) : [];
  const treffer = activeFilter === 'all' ? allResults : allResults.filter(result => result.type === activeFilter);
  const searchResults = leer ? [...zuletzt, ...schnell] : treffer;

  const filters = [
    { id: 'all', label: 'Alle', icon: 'search' },
    { id: 'player', label: 'Spieler', icon: 'users' },
    { id: 'match', label: 'Spiele', icon: 'football' },
    { id: 'transaction', label: 'Finanzen', icon: 'euro' },
    { id: 'ban', label: 'Sperren', icon: 'ban' },
    { id: 'bier', label: 'Biere', icon: 'beer' }
  ];

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setQuery('');
    setSelectedIndex(0);
    onClose?.();
  }, [onClose]);

  const handleSelectResult = useCallback((result) => {
    if (result.ereignis) window.dispatchEvent(new Event(result.ereignis));
    else onNavigate?.(result.tab, result.action);
    if (result.type !== 'schnell') setZuletzt(merkeZuletzt(result));
    handleClose();
  }, [onNavigate, handleClose]);

  const handleOpen = () => {
    setIsOpen(true);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
        return;
      }

      if (!isOpen) return;

      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          handleClose();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => Math.min(prev + 1, searchResults.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (searchResults[selectedIndex]) {
            handleSelectResult(searchResults[selectedIndex]);
          }
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, searchResults, handleClose, handleSelectResult]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeFilter]);

  return (
    <>
      {/* Eigener Ausloeser nur im eingebetteten Fall — im Overlay-Fall sitzt
          der Knopf schon im Kopfbereich. */}
      {!sofortOffen && (
      <button
        onClick={handleOpen}
        className="flex items-center gap-2 px-3 py-2 bg-bg-secondary border border-border-light rounded-lg text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-all duration-200"
        title="Globale Suche (Strg+K)"
      >
        <Icon name="search" size={17} strokeWidth={2.2} />
        <span className="hidden sm:inline text-sm">Suchen...</span>
        <span className="hidden sm:inline text-xs bg-bg-tertiary px-1.5 py-0.5 rounded border border-border-light">
          Strg+K
        </span>
      </button>
      )}

      {/* Search Modal */}
      {isOpen && (
        <div className="fixed inset-0 modal-schleier flex items-start justify-center z-[70]"
             style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + clamp(12px, 8dvh, 80px))' }}
             onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
          <div role="dialog" aria-modal="true" aria-label="Suche" className="overflow-hidden bg-bg-primary border border-border-light rounded-lg shadow-xl w-full max-w-2xl mx-4">
            {/* Search Input */}
            <div className="p-4 border-b border-border-light">
              <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center">
                  <Icon name="search" size={17} strokeWidth={2.2} className="text-text-tertiary" />
                </div>
                {/* autoFocus statt Suche nach dem Platzhalter: die fand das
                    Suchfeld der Seite dahinter. */}
                <input
                  autoFocus
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Spieler, Spiele, Biere, Sperren – alle Saisons"
                  className="w-full pl-10 pr-4 py-3 bg-bg-secondary border border-border-light rounded-lg text-text-primary placeholder-text-secondary focus:outline-none focus:ring-2 focus:ring-fifa-green focus:border-transparent"
                />
              </div>
              <button type="button" onClick={handleClose} aria-label="Suche schließen"
                      className="w-11 h-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0">
                <Icon name="x" size={18} strokeWidth={2.4} />
              </button>
              </div>

              {/* Filter Buttons */}
              {!leer && <div className="flex flex-wrap gap-2 mt-4">
                {filters.map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all duration-200 ${
                      activeFilter === filter.id
                        ? 'bg-fifa-green text-[color:var(--brand-auf)]'
                        : 'bg-bg-secondary text-text-muted hover:bg-bg-tertiary hover:text-text-primary border border-border-light'
                    }`}
                  >
                    <Icon name={filter.icon} size={14} strokeWidth={2.2} />
                    <span>{filter.label}</span>
                  </button>
                ))}
              </div>}
            </div>

            {/* Search Results */}
            <div className="max-h-[min(24rem,55dvh)] overflow-y-auto">
              {leer ? (
                <div className="p-2">
                  {zuletzt.length > 0 && (
                    <>
                      <div className="flex items-center justify-between px-3">
                        <h3 className="text-caption1 font-semibold text-text-tertiary">Zuletzt gesucht</h3>
                        <button type="button" onClick={() => { leereZuletzt(); setZuletzt([]); }}
                                className="btn-compact min-h-[2.5rem] px-2 text-caption1 font-medium text-text-secondary">Leeren</button>
                      </div>
                      {zuletzt.map((r, i) => <Zeile key={`${r.type}-${r.id}`} result={r} gewaehlt={i === selectedIndex} onWahl={handleSelectResult} />)}
                    </>
                  )}
                  <h3 className="text-caption1 font-semibold text-text-tertiary px-3 pt-2 pb-1">Schnell hin</h3>
                  {schnell.map((r, i) => (
                    <Zeile key={r.id} result={r} gewaehlt={zuletzt.length + i === selectedIndex} onWahl={handleSelectResult} />
                  ))}
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-6 text-center text-text-secondary">
                  <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center">
                    <Icon name="search" size={26} strokeWidth={1.8} />
                  </div>
                  <p>Keine Ergebnisse für &quot;{query}&quot;</p>
                </div>
              ) : (
                <div className="p-2">
                  {searchResults.map((result, index) => (
                    <Zeile key={`${result.type}-${result.id}`} result={result} gewaehlt={index === selectedIndex} onWahl={handleSelectResult} />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-border-light bg-bg-secondary">
              <div className="flex items-center justify-between text-xs text-text-secondary">
                <div className="flex items-center gap-4">
                  <span className="hidden sm:inline">↑↓ Navigation</span>
                  <span className="hidden sm:inline">⏎ Auswählen</span>
                  <span className="hidden sm:inline">Esc Schließen</span>
                </div>
                <span>{leer ? 'Ab zwei Buchstaben wird gesucht.' : `${treffer.length} ${treffer.length === 1 ? 'Ergebnis' : 'Ergebnisse'}`}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Zeile({ result, gewaehlt, onWahl }) {
  return (
    <button type="button" onClick={() => onWahl(result)}
            className={`w-full text-left p-3 rounded-lg border transition-colors duration-200 ${
              gewaehlt ? 'bg-bg-tertiary border-fifa-green' : 'border-transparent hover:bg-bg-secondary'}`}>
      <span className="flex items-center gap-3">
        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-bg-tertiary text-text-tertiary flex items-center justify-center">
          <Icon name={result.icon} size={16} strokeWidth={2.2} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-medium text-text-primary truncate">{result.title}</span>
            {result.category && (
              <span className="text-xs bg-bg-tertiary px-2 py-1 rounded border border-border-light text-text-secondary flex-shrink-0">{result.category}</span>
            )}
          </span>
          {result.description && <span className="block text-sm text-text-secondary truncate">{result.description}</span>}
        </span>
      </span>
    </button>
  );
}

/** Wohin man am oeftesten will, ohne etwas zu tippen. */
function schnellziele({ matches, bans, darfEintragen }) {
  const letztes = matches?.[0];
  const gesperrt = (bans || []).filter((b) => b.fifa_version === letztes?.fifa_version
    && (b.totalgames || 0) > (b.matchesserved || 0)).length;
  return [
    letztes && {
      id: 'letztes', icon: 'football', title: 'Letztes Spiel', tab: 'matches',
      description: `${getTeamDisplay('AEK', letztes.fifa_version)} ${letztes.goalsa || 0}:${letztes.goalsb || 0} ${getTeamDisplay('Real', letztes.fifa_version)}, ${new Date(letztes.date).toLocaleDateString('de-DE')}`,
    },
    darfEintragen && { id: 'eintragen', icon: 'plus', title: 'Spiel eintragen', tab: 'spielEintragen' },
    { id: 'schnaps', icon: 'glass', title: 'Schnaps zählen', ereignis: 'schnellerfassung-oeffnen' },
    { id: 'abend', icon: 'calendar', title: 'Letzter Abend', description: 'Spiele, Sterne und Getränke im Rückblick', tab: 'rueckblick' },
    {
      id: 'gesperrt', icon: 'ban', title: 'Gesperrte Spieler', tab: 'bans',
      description: bans ? (gesperrt ? `${gesperrt} gerade gesperrt` : 'Gerade keiner') : '',
    },
    { id: 'rechnung', icon: 'swap', title: 'Offene Rechnung', description: 'Wer schuldet wem wie viel?', tab: 'finanzen' },
  ].filter(Boolean).map((z) => ({ type: 'schnell', ...z }));
}

/** "FC24 · " vor die Beschreibung, sonst weiss man beim Treffer nicht, wann. */
const saison = (zeile) => (zeile?.fifa_version ? `${zeile.fifa_version} · ` : '');

/** Namen aus einer Torliste — Liste oder JSON-Text, Eintraege Text oder {player}. */
function torschuetzen(liste) {
  try {
    const l = typeof liste === 'string' ? JSON.parse(liste) : liste;
    return Array.isArray(l) ? l.map((t) => (typeof t === 'string' ? t : t?.player)).filter(Boolean) : [];
  } catch { return []; }
}

function getSearchResults(query, data) {
  if (!query || query.length < 2) return [];

  const results = [];
  const searchTerm = query.trim().toLowerCase();
  if (!searchTerm) return [];

  // Biere aus dem Katalog der Bierboerse
  if (data.biere) {
    data.biere.forEach((bier) => {
      if (
        bier.name?.toLowerCase().includes(searchTerm) ||
        bier.brauerei?.toLowerCase().includes(searchTerm) ||
        bier.art?.toLowerCase().includes(searchTerm)
      ) {
        results.push({
          type: 'bier',
          id: `bier-${bier.id}`,
          icon: 'beer',
          title: bier.name,
          description: [bier.brauerei, bier.art,
            bier.alkohol ? `${Number(bier.alkohol).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %` : null]
            .filter(Boolean).join(' • ') || 'Keine weiteren Angaben',
          category: 'Bier',
          tab: 'abend',
          action: { type: 'showBier', bierId: bier.id }
        });
      }
    });
  }

  // Search Players
  if (data.players) {
    data.players.forEach(player => {
      if (
        player.name?.toLowerCase().includes(searchTerm) ||
        getTeamDisplay(player.team, player.fifa_version)?.toLowerCase().includes(searchTerm) ||
        player.position?.toLowerCase().includes(searchTerm)
      ) {
        results.push({
          type: 'player',
          id: player.id,
          icon: 'user',
          title: player.name,
          description: `${saison(player)}${getTeamDisplay(player.team, player.fifa_version)} • ${player.position} • ${(Number(player.value) || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio €`,
          category: 'Spieler',
          tab: 'squad',
          action: { type: 'showPlayer', playerId: player.id }
        });
      }
    });
  }

  // Search Matches
  if (data.matches) {
    data.matches.forEach(match => {
      const matchDate = new Date(match.date).toLocaleDateString('de-DE');
      const heim = getTeamDisplay('AEK', match.fifa_version);
      const gast = getTeamDisplay('Real', match.fifa_version);
      const ergebnis = `${match.goalsa || 0}:${match.goalsb || 0}`;
      const searchableText = [matchDate, heim, ergebnis, gast, match.manofthematch,
        ...torschuetzen(match.goalslista), ...torschuetzen(match.goalslistb)].filter(Boolean).join(' ');
      
      // Alle Woerter muessen vorkommen, die Reihenfolge ist egal: „dynamo 3:1".
      const text = searchableText.toLowerCase();
      if (searchTerm.split(/\s+/).every((wort) => text.includes(wort))) {
        results.push({
          type: 'match',
          id: match.id,
          datum: match.date,
          icon: 'football',
          title: `${heim} ${ergebnis} ${gast}`,
          description: `${saison(match)}${matchDate} • ${match.manofthematch ? `SdS: ${match.manofthematch}` : 'Kein SdS'}`,
          category: 'Spiel',
          tab: 'matches',
          action: { type: 'showMatch', matchId: match.id }
        });
      }
    });
  }

  // Search Bans
  if (data.bans && data.players) {
    data.bans.forEach(ban => {
      const player = data.players.find(p => p.id === ban.player_id);
      const playerName = player?.name || ban.player_name || 'Unbekannt';
      const remaining = (ban.totalgames || 0) - (ban.matchesserved || 0);
      
      if (
        playerName.toLowerCase().includes(searchTerm) ||
        ban.type?.toLowerCase().includes(searchTerm) ||
        ban.reason?.toLowerCase().includes(searchTerm)
      ) {
        results.push({
          type: 'ban',
          id: ban.id,
          icon: 'ban',
          title: playerName,
          description: `${ban.type} • ${remaining > 0 ? `${remaining} ${remaining === 1 ? 'Spiel' : 'Spiele'} verbleibend` : 'Abgelaufen'}`,
          category: 'Sperre',
          tab: 'bans',
          action: { type: 'showBan', banId: ban.id }
        });
      }
    });
  }

  // Search Transactions
  if (data.transactions) {
    data.transactions.forEach(transaction => {
      const amount = transaction.amount || 0;
      const formattedAmount = `${amount > 0 ? '+' : ''}${Number(amount).toLocaleString('de-DE')} €`;
      const date = new Date(transaction.date).toLocaleDateString('de-DE');
      
      if (
        transaction.type?.toLowerCase().includes(searchTerm) ||
        transaction.info?.toLowerCase().includes(searchTerm) ||
        formattedAmount.includes(searchTerm) ||
        String(amount).includes(searchTerm)
      ) {
        results.push({
          type: 'transaction',
          id: transaction.id,
          datum: transaction.date,
          icon: 'euro',
          title: `${transaction.type || 'Transaktion'} • ${formattedAmount}`,
          description: `${date} • ${transaction.info || 'Keine Beschreibung'}`,
          category: 'Finanzen',
          tab: 'finanzen',
          action: { type: 'showTransaction', transactionId: transaction.id }
        });
      }
    });
  }

  // Sort results by relevance (exact matches first, then partial matches)
  return results.sort((a, b) => {
    const aExact = a.title.toLowerCase().includes(searchTerm);
    const bExact = b.title.toLowerCase().includes(searchTerm);
    
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    
    // Bei Spielen und Buchungen zaehlt das juengste zuerst.
    if (a.datum && b.datum && a.datum !== b.datum) return a.datum < b.datum ? 1 : -1;

    return a.title.localeCompare(b.title);
  }).slice(0, 10); // Limit to 10 results
}