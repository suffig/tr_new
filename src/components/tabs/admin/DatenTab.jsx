import { useState } from 'react';
import Icon from '../../icons/Icon';
import { useSupabaseQuery } from '../../../hooks/useSupabase';
import { getTeamDisplay } from '../../../constants/teams';
import { deleteMatch } from '../../../services/matchService';
import { loescheBuchung } from '../../../services/buchung';
import { loescheSpieler, loescheSperre } from '../../../utils/papierkorb';
import { tabelleFehlt } from '../../../utils/supabase';
import { holeZurueck, meldeGeloescht } from '../../rueckgaengig';
import TeamLogo from '../../TeamLogo';
import Wischzeile, { Wischhinweis } from '../../Wischzeile';
import LoadingSpinner from '../../LoadingSpinner';
import toast from 'react-hot-toast';

/** Alles durchsuchen, löschen und zurückholen. `onBearbeiten` öffnet ein Spiel im Formular. */
export default function DatenTab({ start = 'matches', onBearbeiten }) {
  const [activeSection, setActiveSection] = useState(start);
  // Mehrere Spiele auf einmal: erst auf Wunsch, sonst stehen überall Kästchen.
  const [auswahl, setAuswahl] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatches, setSelectedMatches] = useState(new Set());

  // Data queries - sorted by newest first
  const { data: players, refetch: refetchPlayers } = useSupabaseQuery('players', '*', {
    order: { column: 'id', ascending: false }
  });
  const { data: matches, refetch: refetchMatches } = useSupabaseQuery('matches', '*', {
    order: { column: 'date', ascending: false }
  });
  const { data: bans, refetch: refetchBans } = useSupabaseQuery('bans', '*', {
    order: { column: 'id', ascending: false }
  });
  const { data: transactions, refetch: refetchTransactions } = useSupabaseQuery('transactions', '*', {
    order: { column: 'date', ascending: false }
  });

  const { data: papierkorb, error: korbFehler, loading: korbLaedt, refetch: refetchKorb } = useSupabaseQuery('papierkorb', '*', {
    order: { column: 'id', ascending: false }
  });
  // Ohne db/35 gibt es keinen Papierkorb, und Loeschen ist endgueltig.
  const ohneKorb = tabelleFehlt(korbFehler);
  const endgueltig = ohneKorb ? '\n\nDas lässt sich nicht rückgängig machen!' : '';

  const sections = [
    { id: 'matches', label: 'Spiele' },
    { id: 'players', label: 'Spieler' },
    { id: 'bans', label: 'Sperren' },
    { id: 'transactions', label: 'Buchungen' },
  ];

  // Clear search when switching sections
  const handleSectionChange = (sectionId) => {
    setActiveSection(sectionId);
    setSearchQuery('');
    setSelectedMatches(new Set());
    setAuswahl(false);
  };

  // Match selection handlers
  const handleMatchSelection = (matchId, isSelected) => {
    const newSelection = new Set(selectedMatches);
    if (isSelected) {
      newSelection.add(matchId);
    } else {
      newSelection.delete(matchId);
    }
    setSelectedMatches(newSelection);
  };

  const handleSelectAllMatches = (matches) => {
    const filteredMatches = filterMatches(matches);
    if (selectedMatches.size === filteredMatches.length) {
      // Deselect all
      setSelectedMatches(new Set());
    } else {
      // Select all
      setSelectedMatches(new Set(filteredMatches.map(m => m.id)));
    }
  };

  const handleBulkDeleteSelected = async () => {
    if (selectedMatches.size === 0) {
      toast.error('Keine Spiele ausgewählt');
      return;
    }

    const selectedMatchObjects = matches?.filter(m => selectedMatches.has(m.id)) || [];
    const totalTransactions = selectedMatchObjects.reduce((count, match) => {
      return count + (transactions?.filter(t => t.match_id === match.id).length || 0);
    }, 0);

    let confirmMessage = `${selectedMatches.size} ausgewählte Spiele wirklich löschen?`;
    if (totalTransactions > 0) {
      confirmMessage += `\n\nAchtung: ${totalTransactions} zugehörige Transaktion(en) werden ebenfalls gelöscht.`;
    }
    if (!confirm(confirmMessage + endgueltig)) return;

    setLoading(true);
    let deletedCount = 0;
    let failedCount = 0;
    const geloescht = [];

    try {
      // Delete matches one by one to handle individual errors
      for (const matchId of selectedMatches) {
        try {
          geloescht.unshift(await deleteMatch(matchId)); // zuletzt geloescht, zuerst zurueck
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete match ${matchId}:`, error);
          failedCount++;
        }
      }

      setSelectedMatches(new Set());
      setAuswahl(false);

      // Show results
      if (deletedCount > 0 && failedCount === 0) {
        meldeGeloescht(`${deletedCount} ${deletedCount === 1 ? 'Spiel' : 'Spiele'} gelöscht`, geloescht);
      } else if (deletedCount > 0 && failedCount > 0) {
        meldeGeloescht(`${deletedCount} Spiele gelöscht, ${failedCount} fehlgeschlagen`, geloescht);
      } else {
        toast.error(`Alle ${failedCount} Löschvorgänge fehlgeschlagen`);
      }

      // Refresh data
      refetchMatches();
      refetchTransactions();
      
      // Force refresh after delay
      setTimeout(() => {
        refetchMatches();
        refetchTransactions();
      }, 1000);

    } catch (error) {
      console.error('Bulk delete error:', error);
      toast.error('Fehler beim Bulk-Löschen: ' + error.message);
      setSelectedMatches(new Set());
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlayer = async (player) => {
    const relatedBans = bans?.filter(ban => ban.player_id === player.id || ban.player_name === player.name) || [];
    
    let confirmMessage = `${player.name} (${getTeamDisplay(player.team)}) wirklich löschen?`;
    if (relatedBans.length > 0) {
      confirmMessage += `\n\nAchtung: ${relatedBans.length} zugehörige Sperre(n) werden ebenfalls gelöscht.`;
    }
    if (player.goals && player.goals > 0) {
      confirmMessage += `\nDer Spieler hat ${player.goals} Tor(e) erzielt.`;
    }
    
    if (!confirm(confirmMessage + endgueltig)) return;
    
    setLoading(true);
    try {
      const eintrag = await loescheSpieler(player);
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      meldeGeloescht(`${player.name} gelöscht`, [eintrag]);
      refetchPlayers();
      if (relatedBans.length > 0) {
        refetchBans(); // Refresh bans in case they were cascade deleted
      }
    } catch (error) {
      toast.error('Fehler beim Löschen des Spielers: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMatch = async (match) => {
    const relatedTransactions = transactions?.filter(t => t.match_id === match.id) || [];
    const matchResult = `${getTeamDisplay('AEK')} ${match.goalsa || 0} - ${match.goalsb || 0} ${getTeamDisplay('Real')}`;
    
    let confirmMessage = `Das Spiel vom ${new Date(match.date).toLocaleDateString('de-DE')} (${matchResult}) wirklich löschen?`;
    if (relatedTransactions.length > 0) {
      confirmMessage += `\n\nAchtung: ${relatedTransactions.length} zugehörige Transaktion(en) werden ebenfalls gelöscht.`;
    }
    if (match.manofthematch) {
      confirmMessage += `\nSpieler des Spiels: ${match.manofthematch}`;
    }
    
    if (!confirm(confirmMessage + endgueltig)) return;
    
    setLoading(true);
    try {
      meldeGeloescht('Spiel gelöscht', [await deleteMatch(match.id)]);
      
      // Refresh all data to ensure UI is updated
      refetchMatches();
      refetchTransactions();
      
      // Also refresh other data that might be affected
      setTimeout(() => {
        // Force a full data refresh after a short delay to ensure all changes are reflected
        refetchMatches();
        refetchTransactions();
      }, 1000);
      
    } catch (error) {
      console.error('Error deleting match:', error);
      
      // Provide more specific error messages based on the error type
      let errorMessage = 'Fehler beim Löschen des Spiels: ';
      if (error.message.includes('not found')) {
        errorMessage += `Spiel mit ID ${match.id} wurde nicht in der Datenbank gefunden. Möglicherweise wurde es bereits gelöscht.`;
      } else if (error.message.includes('Invalid match ID')) {
        errorMessage += `Ungültige Spiel-ID: ${match.id}`;
      } else if (error.message.includes('fetch failed') || error.message.includes('network')) {
        errorMessage += 'Netzwerkfehler. Prüfe dein Netz.';
      } else {
        errorMessage += error.message;
      }
      
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBan = async (ban) => {
    const playerName = ban.player_name || (ban.player_id && players ? 
      players.find(p => p.id === ban.player_id)?.name : 'Unbekannter Spieler');
    const remaining = Math.max(0, (ban.totalgames || 0) - (ban.matchesserved || 0));
    
    let confirmMessage = `Die Sperre für ${playerName} wirklich löschen?`;
    confirmMessage += `\nSperrtyp: ${ban.type}`;
    if (remaining > 0) {
      confirmMessage += `\nNoch ${remaining} Spiel(e) verbleibend`;
    } else {
      confirmMessage += `\nSperre bereits abgesessen`;
    }
    if (ban.reason) {
      confirmMessage += `\nGrund: ${ban.reason}`;
    }
    
    if (!confirm(confirmMessage + endgueltig)) return;
    
    setLoading(true);
    try {
      const eintrag = await loescheSperre(ban, playerName);
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      meldeGeloescht(`Sperre für ${playerName} gelöscht`, [eintrag]);
      refetchBans();
    } catch (error) {
      toast.error('Fehler beim Löschen der Sperre: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTransaction = async (transaction) => {
    const matchContext = transaction.match_id && matches ? 
      matches.find(m => m.id === transaction.match_id) : null;
    
    let confirmMessage = `Die Buchung „${transaction.type}“ wirklich löschen?`;
    confirmMessage += `\nBetrag: ${transaction.amount > 0 ? '+' : ''}${Number(transaction.amount).toLocaleString('de-DE')} € (${getTeamDisplay(transaction.team)})`;
    confirmMessage += '\nDas Konto wird entsprechend zurückgerechnet.';
    if (transaction.date) {
      confirmMessage += `\nDatum: ${new Date(transaction.date).toLocaleDateString('de-DE')}`;
    }
    if (transaction.info) {
      confirmMessage += `\nInfo: ${transaction.info}`;
    }
    if (matchContext) {
      confirmMessage += `\nZugehöriges Spiel: ${new Date(matchContext.date).toLocaleDateString('de-DE')} (${getTeamDisplay('AEK')} ${matchContext.goalsa || 0} - ${matchContext.goalsb || 0} ${getTeamDisplay('Real')})`;
    }
    
    if (!confirm(confirmMessage + endgueltig)) return;
    
    setLoading(true);
    try {
      const eintrag = await loescheBuchung(transaction);
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      meldeGeloescht('Buchung gelöscht', [eintrag]);
      refetchTransactions();
    } catch (error) {
      toast.error('Fehler beim Löschen der Transaktion: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Filter functions
  const filterPlayers = (players) => {
    if (!searchQuery) return players || [];
    return (players || []).filter(player => 
      player.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      player.team?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      player.position?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const filterKorb = (liste) => (liste || []).filter((e) =>
    `${e.art} ${e.titel} ${e.saison || ''}`.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleZurueckholen = async (eintrag) => {
    setLoading(true);
    await holeZurueck([eintrag.id]);
    refetchKorb();
    setLoading(false);
  };

  const filterMatches = (matches) => {
    if (!searchQuery) return matches || [];
    return (matches || []).filter(match => 
      new Date(match.date).toLocaleDateString('de-DE').includes(searchQuery) ||
      match.manofthematch?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const filterBans = (bans) => {
    if (!searchQuery) return bans || [];
    return (bans || []).filter(ban => {
      const playerName = ban.player_name || (ban.player_id && players ? 
        players.find(p => p.id === ban.player_id)?.name : '');
      return playerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ban.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ban.team?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ban.reason?.toLowerCase().includes(searchQuery.toLowerCase());
    });
  };

  const filterTransactions = (transactions) => {
    if (!searchQuery) return transactions || [];
    return (transactions || []).filter(transaction =>
      transaction.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transaction.team?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transaction.info?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      transaction.amount?.toString().includes(searchQuery)
    );
  };

  const datum = (d) => new Date(d).toLocaleDateString('de-DE');
  const euro = (n) => `${n > 0 ? '+' : ''}${Number(n).toLocaleString('de-DE')} €`;
  const ergebnis = (m) => `${getTeamDisplay('AEK')} ${m.goalsa || 0}:${m.goalsb || 0} ${getTeamDisplay('Real')}`;
  const spielerName = (ban) => ban.player_name || players?.find((p) => p.id === ban.player_id)?.name || 'Unbekannter Spieler';

  const loeschen = (was, tun) => (
    <button type="button" onClick={tun} disabled={loading} aria-label={`${was} löschen`}
            className="btn-compact w-11 h-11 rounded-xl text-system-red flex items-center justify-center disabled:opacity-50">
      <Icon name="trash" size={18} strokeWidth={2} />
    </button>
  );

  /* Je Bereich dieselbe Zeile: was, Einzelheiten, Knöpfe. */
  const bereiche = {
    matches: {
      alle: matches, liste: filterMatches(matches),
      zeile: (m) => ({
        titel: ergebnis(m),
        unter: [datum(m.date), m.manofthematch && `Spieler des Spiels: ${m.manofthematch}`],
        weg: !auswahl && (() => handleDeleteMatch(m)),
        aendern: !auswahl && onBearbeiten && (() => onBearbeiten(m)),
        knoepfe: !auswahl && (
          <>
            {onBearbeiten && (
              <button type="button" onClick={() => onBearbeiten(m)} disabled={loading} aria-label={`Spiel vom ${datum(m.date)} bearbeiten`}
                      className="btn-compact w-11 h-11 rounded-xl text-text-secondary flex items-center justify-center disabled:opacity-50">
                <Icon name="edit" size={18} strokeWidth={2} />
              </button>
            )}
            {loeschen(`Spiel vom ${datum(m.date)}`, () => handleDeleteMatch(m))}
          </>
        ),
      }),
    },
    players: {
      alle: players, liste: filterPlayers(players),
      zeile: (p) => ({
        team: p.team, titel: p.name,
        unter: [p.position, getTeamDisplay(p.team), p.goals > 0 && `${p.goals} ${p.goals === 1 ? 'Tor' : 'Tore'}`],
        weg: () => handleDeletePlayer(p),
        knoepfe: loeschen(p.name, () => handleDeletePlayer(p)),
      }),
    },
    bans: {
      alle: bans, liste: filterBans(bans),
      zeile: (b) => {
        const rest = Math.max(0, (b.totalgames || 0) - (b.matchesserved || 0));
        return {
          team: b.team, titel: spielerName(b),
          unter: [b.type, rest ? `noch ${rest} von ${b.totalgames} ${b.totalgames === 1 ? 'Spiel' : 'Spielen'}` : 'abgesessen',
            b.reason && b.reason !== b.type && b.reason],
          weg: () => handleDeleteBan(b),
          knoepfe: loeschen(`Sperre von ${spielerName(b)}`, () => handleDeleteBan(b)),
        };
      },
    },
    transactions: {
      alle: transactions, liste: filterTransactions(transactions),
      zeile: (t) => {
        const spiel = t.match_id && matches?.find((m) => m.id === t.match_id);
        return {
          team: t.team, titel: <>{t.type} <span className={`num-tabular ${t.amount > 0 ? 'text-system-green' : 'text-system-red'}`}>{euro(t.amount)}</span></>,
          unter: [t.date && datum(t.date), t.info, spiel && `Spiel ${spiel.goalsa || 0}:${spiel.goalsb || 0}`],
          weg: () => handleDeleteTransaction(t),
          knoepfe: loeschen(`${t.type} ${euro(t.amount)}`, () => handleDeleteTransaction(t)),
        };
      },
    },
    papierkorb: {
      alle: papierkorb, liste: filterKorb(papierkorb),
      zeile: (e) => ({
        titel: e.titel,
        unter: [e.art, e.saison, e.geloescht_am && `gelöscht am ${datum(e.geloescht_am)}`],
        knoepfe: (
          <button type="button" onClick={() => handleZurueckholen(e)} disabled={loading} className="btn-secondary btn-sm disabled:opacity-50">
            Zurückholen
          </button>
        ),
      }),
    },
  };
  const { alle, liste, zeile } = bereiche[activeSection];
  const aktiv = sections.find((x) => x.id === activeSection)?.label || 'Papierkorb';
  const laedt = loading || (activeSection === 'papierkorb' && korbLaedt) || (!alle && !(activeSection === 'papierkorb' && ohneKorb));
  const waehlbar = activeSection === 'matches' && liste.length > 1;

  return (
    <div className="p-4 pb-24 mobile-safe-bottom">
      {activeSection !== 'papierkorb' && (
      <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Was">
        {sections.map((x) => (
          <button key={x.id} type="button" onClick={() => handleSectionChange(x.id)} aria-pressed={activeSection === x.id}
                  className={`btn-compact flex-auto min-h-[2.5rem] px-1.5 rounded-full text-footnote font-semibold ${
                    activeSection === x.id ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>
            {x.label}
          </button>
        ))}
      </div>
      )}

      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"><Icon name="search" size={18} strokeWidth={2} /></span>
        <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
               placeholder={`${aktiv} durchsuchen`} aria-label={`${aktiv} durchsuchen`} className="form-input !pl-11" />
      </div>

      <div className="flex items-center justify-between min-h-[2.75rem] mt-1 px-1 text-footnote text-text-tertiary">
        <span>{searchQuery ? `${liste.length} von ${alle?.length || 0}` : `${alle?.length || 0} ${alle?.length === 1 ? 'Eintrag' : 'Einträge'}`}</span>
        {waehlbar && (auswahl ? (
          <span className="flex items-center gap-4">
            <button type="button" className="btn-compact min-h-[2.5rem] font-semibold text-system-blue" onClick={() => handleSelectAllMatches(matches)}>
              {selectedMatches.size === liste.length ? 'Keine' : 'Alle'}
            </button>
            <button type="button" className="btn-compact min-h-[2.5rem] font-semibold text-text-secondary" onClick={() => { setAuswahl(false); setSelectedMatches(new Set()); }}>
              Abbrechen
            </button>
          </span>
        ) : (
          <button type="button" className="btn-compact min-h-[2.5rem] font-semibold text-system-blue" onClick={() => setAuswahl(true)}>Auswählen</button>
        ))}
      </div>

      {activeSection === 'papierkorb' && ohneKorb ? (
        <p className="modern-card text-footnote text-text-secondary">
          Den Papierkorb gibt es erst, wenn <code>db/35_buchungen_am_stueck.sql</code> in Supabase ausgeführt ist.
        </p>
      ) : laedt ? (
        <LoadingSpinner message={!loading ? 'Lade …' : activeSection === 'papierkorb' ? 'Hole zurück …' : 'Lösche …'} />
      ) : !liste.length ? (
        <p className="modern-card text-center text-footnote text-text-tertiary py-8">
          {searchQuery ? 'Nichts gefunden' : activeSection === 'papierkorb' ? 'Der Papierkorb ist leer' : 'Noch nichts eingetragen'}
        </p>
      ) : (
        <div className="modern-card p-0 overflow-hidden divide-y divide-separator">
          {liste.map((e) => {
            const z = zeile(e);
            const inhalt = (
              <>
                {auswahl && (
                  <input type="checkbox" checked={selectedMatches.has(e.id)} onChange={(x) => handleMatchSelection(e.id, x.target.checked)}
                         className="w-5 h-5 flex-shrink-0" />
                )}
                {z.team && <TeamLogo team={z.team} size="sm" className="flex-shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block karten-titel break-words">{z.titel}</span>
                  <span className="block text-footnote text-text-tertiary break-words">{z.unter.filter(Boolean).join(' · ')}</span>
                </span>
              </>
            );
            return (
              <Wischzeile key={e.id} links={z.weg && { text: 'Löschen', icon: 'trash', tun: z.weg }}
                          rechts={z.aendern && { text: 'Bearbeiten', icon: 'edit', tun: z.aendern }}>
              <div className="flex items-center gap-1 pl-4 pr-2 py-2 min-h-[3.75rem]">
                {auswahl
                  ? <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer min-h-[2.75rem]">{inhalt}</label>
                  : <div className="flex items-center gap-3 min-w-0 flex-1">{inhalt}</div>}
                {z.knoepfe && <div className="flex items-center flex-shrink-0">{z.knoepfe}</div>}
              </div>
              </Wischzeile>
            );
          })}
        </div>
      )}
      {activeSection !== 'papierkorb' && !auswahl && !laedt && liste.length > 0 && (
        <Wischhinweis>Nach links wischen löscht{activeSection === 'matches' ? ', nach rechts bearbeitet' : ''}.</Wischhinweis>
      )}

      {selectedMatches.size > 0 && (
        <button type="button" onClick={handleBulkDeleteSelected} disabled={loading}
                className="sticky bottom-4 mt-3 w-full min-h-[3rem] rounded-xl bg-system-red text-white font-semibold disabled:opacity-50">
          {selectedMatches.size} {selectedMatches.size === 1 ? 'Spiel' : 'Spiele'} löschen
        </button>
      )}

      <p className={`mt-4 px-1 text-caption1 ${ohneKorb ? 'text-system-red' : 'text-text-tertiary'}`}>
        {ohneKorb ? 'Gelöschtes lässt sich nicht zurückholen.'
          : 'Gelöschtes liegt im Papierkorb. Beim Zurückholen werden Geld und Tore wieder verbucht.'}
      </p>
    </div>
  );
}
