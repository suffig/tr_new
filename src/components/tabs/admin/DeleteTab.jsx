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
import LoadingSpinner from '../../LoadingSpinner';
import toast from 'react-hot-toast';

export default function DeleteTab() {
  const [activeSection, setActiveSection] = useState('players');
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
    { id: 'players', label: 'Spieler löschen', icon: 'users' },
    { id: 'matches', label: 'Spiele löschen (Einzel & Bulk)', icon: 'football' },
    { id: 'bans', label: 'Sperren löschen', icon: 'ban' },
    { id: 'transactions', label: 'Transaktionen löschen', icon: 'euro' },
    { id: 'papierkorb', label: 'Papierkorb', icon: 'undo' },
  ];

  // Clear search when switching sections
  const handleSectionChange = (sectionId) => {
    setActiveSection(sectionId);
    setSearchQuery('');
    setSelectedMatches(new Set()); // Clear selection when switching sections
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

      // Clear selection after operation
      setSelectedMatches(new Set());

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

  // Get counts for current section
  const getCurrentCounts = () => {
    switch (activeSection) {
      case 'players':
        return {
          total: players?.length || 0,
          filtered: filterPlayers(players).length
        };
      case 'matches':
        return {
          total: matches?.length || 0,
          filtered: filterMatches(matches).length
        };
      case 'bans':
        return {
          total: bans?.length || 0,
          filtered: filterBans(bans).length
        };
      case 'transactions':
        return {
          total: transactions?.length || 0,
          filtered: filterTransactions(transactions).length
        };
      case 'papierkorb':
        return { total: papierkorb?.length || 0, filtered: filterKorb(papierkorb).length };
      default:
        return { total: 0, filtered: 0 };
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

  const renderPlayersList = () => {
    const filteredPlayers = filterPlayers(players);
    
    if (!filteredPlayers || filteredPlayers.length === 0) {
      return <p className="text-text-muted text-center py-4">
        {searchQuery ? 'Keine Spieler gefunden' : 'Keine Spieler vorhanden'}
      </p>;
    }

    return (
      <div className="space-y-2">
        {filteredPlayers.map((player) => (
          <div key={player.id} className="flex items-center justify-between p-3 bg-bg-tertiary rounded-lg">
            <div className="flex items-center space-x-3">
              <TeamLogo team={player.team} size="sm" className="flex-shrink-0" />
              <div>
                <h4 className="karten-titel">{player.name}</h4>
                <p className="text-sm text-text-muted">
                  {getTeamDisplay(player.team)} • {player.position}
                  {player.goals !== undefined && (
                    <span className="ml-2">• {player.goals} Tore</span>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => handleDeletePlayer(player)}
              disabled={loading}
              className="btn-secondary btn-sm flex-shrink-0 text-system-red hover:bg-system-red/10 disabled:opacity-50"
            >
              <Icon name="trash" size={14} strokeWidth={2} className="flex-shrink-0" />
              Löschen
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderMatchesList = () => {
    const filteredMatches = filterMatches(matches);
    
    if (!filteredMatches || filteredMatches.length === 0) {
      return <p className="text-text-muted text-center py-4">
        {searchQuery ? 'Keine Spiele gefunden' : 'Keine Spiele vorhanden'}
      </p>;
    }

    const allSelected = filteredMatches.length > 0 && filteredMatches.every(match => selectedMatches.has(match.id));
    const someSelected = selectedMatches.size > 0;

    return (
      <div className="space-y-4">
        {/* Bulk actions header */}
        <div className="flex items-center justify-between p-3 bg-bg-secondary rounded-lg border">
          <div className="flex items-center space-x-3">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => handleSelectAllMatches(matches)}
                className="w-4 h-4 text-system-green focus:ring-system-green border-border-medium rounded"
              />
              <span className="text-sm text-text-primary">
                {allSelected ? 'Alle abwählen' : 'Alle auswählen'} ({filteredMatches.length})
              </span>
            </label>
            {selectedMatches.size > 0 && (
              <span className="text-sm text-system-green font-medium">
                {selectedMatches.size} ausgewählt
              </span>
            )}
          </div>
          
          {someSelected && (
            <button
              onClick={handleBulkDeleteSelected}
              disabled={loading}
              className="btn-primary btn-sm bg-system-red hover:bg-system-red text-white disabled:opacity-50"
            >
              <Icon name="trash" size={14} strokeWidth={2} className="flex-shrink-0" />
              {selectedMatches.size} Spiele löschen
            </button>
          )}
        </div>

        {/* Matches list */}
        <div className="space-y-2">
          {filteredMatches.map((match) => (
            <div key={match.id} className="flex items-center space-x-3 p-3 bg-bg-tertiary rounded-lg">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedMatches.has(match.id)}
                  onChange={(e) => handleMatchSelection(match.id, e.target.checked)}
                  className="w-4 h-4 text-system-green focus:ring-system-green border-border-medium rounded"
                />
              </label>
              
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="karten-titel">
                      ID {match.id} • {new Date(match.date).toLocaleDateString('de-DE')}
                    </h4>
                    <p className="text-sm text-text-muted">
                      {getTeamDisplay('AEK')} {match.goalsa || 0} - {match.goalsb || 0} {getTeamDisplay('Real')}
                    </p>
                    {match.manofthematch && (
                      <p className="text-xs text-text-muted mt-1">
                        <Icon name="star" size={14} strokeWidth={2} className="flex-shrink-0" />
                        SdS: {match.manofthematch}
                      </p>
                    )}
                  </div>
                  
                  <button
                    onClick={() => handleDeleteMatch(match)}
                    disabled={loading}
                    className="btn-secondary btn-sm flex-shrink-0 text-system-red hover:bg-system-red/10 disabled:opacity-50"
                  >
                    <Icon name="trash" size={14} strokeWidth={2} className="flex-shrink-0" />
                    Einzeln löschen
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderBansList = () => {
    const filteredBans = filterBans(bans);
    
    if (!filteredBans || filteredBans.length === 0) {
      return <p className="text-text-muted text-center py-4">
        {searchQuery ? 'Keine Sperren gefunden' : 'Keine Sperren vorhanden'}
      </p>;
    }

    const getPlayerName = (ban) => {
      if (ban.player_name) return ban.player_name;
      if (ban.player_id && players) {
        const player = players.find(p => p.id === ban.player_id);
        return player ? player.name : 'Unbekannter Spieler';
      }
      return 'Unbekannter Spieler';
    };

    const getRemainingGames = (ban) => {
      const remaining = (ban.totalgames || 0) - (ban.matchesserved || 0);
      return Math.max(0, remaining);
    };

    return (
      <div className="space-y-2">
        {filteredBans.map((ban) => (
          <div key={ban.id} className="flex items-center justify-between p-3 bg-bg-tertiary rounded-lg">
            <div className="flex items-center space-x-3">
              <TeamLogo team={ban.team} size="sm" className="flex-shrink-0" />
              <div>
                <h4 className="karten-titel">{getPlayerName(ban)}</h4>
                <p className="text-sm text-text-muted">
                  {ban.type} • {ban.totalgames || 0} Spiele 
                  {getRemainingGames(ban) > 0 ? ` (${getRemainingGames(ban)} verbleibend)` : ' (abgesessen)'}
                </p>
                {ban.reason && (
                  <p className="text-xs text-text-muted mt-1">
                    Grund: {ban.reason}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={() => handleDeleteBan(ban)}
              disabled={loading}
              className="btn-secondary btn-sm flex-shrink-0 text-system-red hover:bg-system-red/10 disabled:opacity-50"
            >
              <Icon name="trash" size={14} strokeWidth={2} className="flex-shrink-0" />
              Löschen
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderTransactionsList = () => {
    const filteredTransactions = filterTransactions(transactions);
    
    if (!filteredTransactions || filteredTransactions.length === 0) {
      return <p className="text-text-muted text-center py-4">
        {searchQuery ? 'Keine Transaktionen gefunden' : 'Keine Transaktionen vorhanden'}
      </p>;
    }

    const getMatchContext = (transaction) => {
      if (!transaction.match_id || !matches) return null;
      const match = matches.find(m => m.id === transaction.match_id);
      if (!match) return null;
      return `Match: ${new Date(match.date).toLocaleDateString('de-DE')} (${getTeamDisplay('AEK')} ${match.goalsa || 0} - ${match.goalsb || 0} ${getTeamDisplay('Real')})`;
    };

    return (
      <div className="space-y-2">
        {filteredTransactions.map((transaction) => (
          <div key={transaction.id} className="flex items-center justify-between p-3 bg-bg-tertiary rounded-lg">
            <div className="flex items-center space-x-3">
              <TeamLogo team={transaction.team} size="sm" className="flex-shrink-0" />
              <div className="flex-1">
                <h4 className="karten-titel">{transaction.type}</h4>
                <p className="text-sm text-text-muted">
                  <span className={transaction.amount > 0 ? 'text-system-green' : 'text-system-red'}>
                    {transaction.amount > 0 ? '+' : ''}{Number(transaction.amount).toLocaleString('de-DE')} €
                  </span>
                  {transaction.date && (
                    <span className="ml-2">• {new Date(transaction.date).toLocaleDateString('de-DE')}</span>
                  )}
                </p>
                {transaction.info && (
                  <p className="text-xs text-text-muted mt-1">
                    {transaction.info}
                  </p>
                )}
                {getMatchContext(transaction) && (
                  <p className="text-xs text-system-blue mt-1">
                    <Icon name="football" size={14} strokeWidth={2} className="flex-shrink-0" />
                    {getMatchContext(transaction)}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={() => handleDeleteTransaction(transaction)}
              disabled={loading}
              className="btn-secondary btn-sm flex-shrink-0 text-system-red hover:bg-system-red/10 disabled:opacity-50"
            >
              <Icon name="trash" size={14} strokeWidth={2} className="flex-shrink-0" />
              Löschen
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderPapierkorb = () => {
    if (ohneKorb) {
      return (
        <p className="text-text-muted text-center py-4">
          Den Papierkorb gibt es erst, wenn <code>db/35_buchungen_am_stueck.sql</code> in Supabase ausgeführt ist.
        </p>
      );
    }
    if (korbLaedt) return <LoadingSpinner message="Lade Papierkorb…" />;
    const liste = filterKorb(papierkorb);
    if (!liste.length) {
      return <p className="text-text-muted text-center py-4">{searchQuery ? 'Nichts gefunden' : 'Der Papierkorb ist leer'}</p>;
    }
    return (
      <div className="space-y-2">
        {liste.map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-3 p-3 bg-bg-tertiary rounded-lg">
            <div className="min-w-0">
              <h4 className="karten-titel truncate">{e.titel}</h4>
              <p className="text-sm text-text-muted">
                {[e.art, e.saison, e.geloescht_am && `gelöscht am ${new Date(e.geloescht_am).toLocaleDateString('de-DE')}`].filter(Boolean).join(' · ')}
              </p>
            </div>
            <button onClick={() => handleZurueckholen(e)} disabled={loading} className="btn-secondary btn-sm flex-shrink-0 disabled:opacity-50">
              <Icon name="undo" size={14} strokeWidth={2} className="flex-shrink-0" />
              Zurückholen
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderSectionContent = () => {
    switch (activeSection) {
      case 'players':
        return renderPlayersList();
      case 'matches':
        return renderMatchesList();
      case 'bans':
        return renderBansList();
      case 'transactions':
        return renderTransactionsList();
      case 'papierkorb':
        return renderPapierkorb();
      default:
        return renderPlayersList();
    }
  };

  return (
    <div className="p-4 pb-20">
      <div className="mb-6">
        <h3 className="karten-titel mb-2">
          Daten löschen
        </h3>
        <p className="text-text-muted text-sm">
          Spieler, Spiele, Sperren und Transaktionen löschen.
        </p>
      </div>

      {/* Section Navigation */}
      <div className="grid grid-cols-2 gap-2 mb-6">
        {sections.map((section) => (
          <button
            key={section.id}
            onClick={() => handleSectionChange(section.id)}
            className={`p-3 rounded-lg text-sm font-medium transition-colors ${section.id === 'papierkorb' ? 'col-span-2' : ''} ${
              activeSection === section.id
                ? section.id === 'papierkorb' ? 'bg-system-blue text-white' : 'bg-system-red text-white'
                : 'bg-bg-tertiary text-text-secondary hover:text-text-primary hover:bg-bg-hover'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Icon name={section.icon} size={16} strokeWidth={2} />
              {section.label}
            </span>
          </button>
        ))}
      </div>

      {/* Search Input */}
      <div className="mb-4">
        <div className="relative">
          <input
            type="text"
            placeholder={`${sections.find(s => s.id === activeSection)?.label.replace(' löschen', '')} durchsuchen...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-border-medium rounded-lg focus:ring-2 focus:ring-system-red focus:border-transparent text-text-primary bg-bg-secondary"
          />
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
            <Icon name="search" size={16} strokeWidth={2} />
          </div>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-text-muted hover:text-text-primary"
            >
              <Icon name="x" size={16} strokeWidth={2.2} />
            </button>
          )}
        </div>
        <div className="flex justify-between items-center mt-2">
          {searchQuery && (
            <p className="text-xs text-text-muted inline-flex items-center gap-1">
              <Icon name="filter" size={13} strokeWidth={2} />
              Gefiltert nach: &ldquo;{searchQuery}&rdquo;
            </p>
          )}
          <p className="text-xs text-text-muted ml-auto">
            {(() => {
              const counts = getCurrentCounts();
              return searchQuery 
                ? `${counts.filtered} von ${counts.total} Einträgen`
                : `${counts.total} Einträge`;
            })()}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="modern-card">
        {loading && <LoadingSpinner message={activeSection === 'papierkorb' ? 'Hole zurück…' : 'Lösche…'} />}
        {!loading && renderSectionContent()}
      </div>

      {ohneKorb ? (
        <div className="mt-6 modern-card bg-system-red/10 border-system-red/25 flex items-start gap-3">
          <Icon name="warning" size={18} strokeWidth={2} className="text-system-red flex-shrink-0" />
          <p className="text-system-red text-sm">Gelöschtes lässt sich nicht zurückholen. Bitte prüfe deine Auswahl.</p>
        </div>
      ) : (
        <p className="mt-4 text-caption1 text-text-tertiary">
          Gelöschtes liegt im Papierkorb. Beim Zurückholen werden Geld, Tore und Spieler des Spiels wieder verbucht.
        </p>
      )}
    </div>
  );
}