import Icon from '../icons/Icon';
import FinanzVerlaufKarte from './finanzen/FinanzVerlaufKarte';
import { useState } from 'react';
import Kraefteverhaeltnis from '../Kraefteverhaeltnis';
import { dez } from '../../utils/zahlen';
import { useSupabaseQuery } from '../../hooks/useSupabase';
import LoadingSpinner from '../LoadingSpinner';
import HorizontalNavigation from '../HorizontalNavigation';
import TeamLogo from '../TeamLogo';
import { getTeamDisplay, getTeamShort } from '../../constants/teams';
import OffeneRechnung from './finanzen/OffeneRechnung';
import '../../styles/match-animations.css';

/** Neueste zuerst; am selben Tag entscheidet die spätere Buchung. */
const neuesteZuerst = (liste) => [...liste].sort((a, b) =>
  String(b.date || '').localeCompare(String(a.date || '')) || (b.id || 0) - (a.id || 0));

/**
 * Buchungstext für die Anzeige. Wechsel sind als „Name · AEK → Real" mit den
 * internen Kürzeln gespeichert; gezeigt werden die Vereine der Saison.
 */
const zweck = (t) => {
  const text = t.info || t.type || 'Transaktion';
  if (!text.includes('→')) return text;
  return text.replace(/\b(AEK|Real)\b(?=\s*(→|$))/g, (k) => getTeamShort(k));
};

export default function FinanzenTab({ onNavigate, showHints = false }) { // eslint-disable-line no-unused-vars
  const [expandedMatches, setExpandedMatches] = useState(null); // null = not yet initialized
  const [currentView, setCurrentView] = useState('overview');
  // Transaction list: discreet filters + "show only the latest" by default
  const [txFilters, setTxFilters] = useState({ team: 'all', type: 'all', search: '' });
  const [txFiltersOpen, setTxFiltersOpen] = useState(false);
  const [txShowAll, setTxShowAll] = useState(false);
  const [showAllNonMatch, setShowAllNonMatch] = useState(false);
  const TX_PREVIEW_COUNT = 10;
  const NON_MATCH_PREVIEW = 5;
  
  const { data: finances, loading: financesLoading, error: financesError, refetch: refetchFinances } = useSupabaseQuery('finances', '*');
  const { data: transactions, loading: transactionsLoading } = useSupabaseQuery(
    'transactions', 
    '*', 
    { order: { column: 'id', ascending: false } }
  );
  const { data: matches, loading: matchesLoading } = useSupabaseQuery(
    'matches', 
    '*', 
    { order: { column: 'id', ascending: false } }
  );
  const { data: players, loading: playersLoading } = useSupabaseQuery('players', '*');
  
  const loading = financesLoading || transactionsLoading || matchesLoading || playersLoading;

  const getTeamFinances = (teamName) => {
    if (!finances) return { balance: 0, debt: 0 };
    return finances.find(f => f.team === teamName) || { balance: 0, debt: 0 };
  };

  const getTeamSquadValue = (teamName) => {
    if (!players) return 0;
    return players
      .filter(p => p.team === teamName)
      .reduce((sum, p) => sum + (p.value || 0), 0);
  };

  const calculateTotalCapital = () => {
    const aekBalance = getTeamFinances('AEK').balance || 0;
    const realBalance = getTeamFinances('Real').balance || 0;
    const aekSquadValueMillions = getTeamSquadValue('AEK');
    const realSquadValueMillions = getTeamSquadValue('Real');
    
    // Convert squad values from millions to euros for total capital calculation
    const aekSquadValueEuros = aekSquadValueMillions * 1_000_000;
    const realSquadValueEuros = realSquadValueMillions * 1_000_000;
    
    return Math.round(aekBalance + realBalance + aekSquadValueEuros + realSquadValueEuros);
  };

  const getTeamTransactions = (teamName) => {
    if (!transactions) return [];
    return neuesteZuerst(transactions.filter(t => t.team === teamName));
  };

  const formatCurrency = (amount) => {
    // Round to whole numbers and format without decimal places
    const roundedAmount = Math.round(amount || 0);
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(roundedAmount);
  };

  // Millionenbetraege wie im Rest der App: "12,0 Mio €". Hier stand "12.0M €"
  // — Punkt statt Komma und eine Abkuerzung, die sonst nirgends vorkommt.
  const formatPlayerValue = (value) => `${dez(value, 1)} Mio €`;

  // Helper function to get color class for positive/negative amounts
  const getAmountColorClass = (amount) => {
    if (amount > 0) return 'text-system-green';
    if (amount < 0) return 'text-system-red';
    return 'text-text-secondary';
  };

  // Transaktionsart -> SVG-Icon + Farbton (statt Emoji, das je Geraet anders
  // aussieht und keinen einheitlichen Strich hat).
  const getTransactionVisual = (type) => {
    switch (type) {
      case 'Preisgeld':
        return { icon: 'trophy', tone: 'text-system-yellow' };
      case 'Sonstiges':
        return { icon: 'trendingUp', tone: 'text-system-green' };
      case 'Strafe':
        return { icon: 'warning', tone: 'text-system-red' };
      case 'Spielerkauf':
        return { icon: 'user', tone: 'text-system-blue' };
      case 'Spielerverkauf':
        return { icon: 'euro', tone: 'text-system-green' };
      case 'SdS Bonus':
        return { icon: 'star', tone: 'text-system-orange' };
      case 'Echtgeld-Ausgleich':
        return { icon: 'wallet', tone: 'text-system-red' };
      case 'Echtgeld-Ausgleich (getilgt)':
        return { icon: 'check', tone: 'text-system-green' };
      default:
        return { icon: 'euro', tone: 'text-text-tertiary' };
    }
  };

  const getMatchNetChange = (matchTransactions, team) => {
    return matchTransactions
      .filter(t => t.team === team)
      .reduce((sum, t) => sum + (t.amount || 0), 0);
  };

  const getExpandedSet = (groups) => {
    if (expandedMatches !== null) return expandedMatches;
    // Auto-open the most recent match group on first render
    const firstId = groups[0]?.match?.id;
    return firstId != null ? new Set([firstId]) : new Set();
  };

  const toggleMatchTransactions = (matchId) => {
    const current = expandedMatches ?? new Set();
    const newExpanded = new Set(current);
    if (newExpanded.has(matchId)) {
      newExpanded.delete(matchId);
    } else {
      newExpanded.add(matchId);
    }
    setExpandedMatches(newExpanded);
  };

  const groupTransactionsByMatch = () => {
    if (!transactions || !matches) return { matchGroups: [], nonMatchTransactions: [] };
    
    // Sort matches by date (newest first)
    const sortedMatches = [...matches].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const matchGroups = [];
    const nonMatchTransactions = [];
    const matchIds = new Set(sortedMatches.map(m => m.id));
    
    // Group transactions by match
    for (const match of sortedMatches) {
      const matchTx = transactions.filter(t => t.match_id === match.id);
      if (matchTx.length) {
        matchGroups.push({ match, transactions: matchTx });
      }
    }
    
    // Find transactions without match_id
    transactions.forEach(t => {
      if (!t.match_id || !matchIds.has(t.match_id)) {
        nonMatchTransactions.push(t);
      }
    });
    
    return { matchGroups, nonMatchTransactions };
  };

  // Distinct transaction types present in the data (for the type filter)
  const transactionTypes = [...new Set((transactions || []).map(t => t.type).filter(Boolean))];

  // Apply the discreet filters (team / type / free-text) to the transaction list
  const getFilteredTransactions = () => {
    let list = transactions || [];
    if (txFilters.team !== 'all') list = list.filter(t => t.team === txFilters.team);
    if (txFilters.type !== 'all') list = list.filter(t => t.type === txFilters.type);
    const q = txFilters.search.trim().toLowerCase();
    if (q) {
      list = list.filter(t =>
        (t.info || '').toLowerCase().includes(q) ||
        (t.type || '').toLowerCase().includes(q)
      );
    }
    return neuesteZuerst(list);
  };

  const txFiltersActive = txFilters.team !== 'all' || txFilters.type !== 'all' || !!txFilters.search.trim();

  // Define views for horizontal navigation
  const views = [
    { id: 'overview', label: 'Übersicht', iconName: 'wallet' },
    // Die Beschriftung kommt aus der Saisonkonfiguration, nicht aus festem
    // Text. Hier stand 'AEK' und 'Real' — die Vereine aus FC25. In FC26
    // spielen Dynamo Dresden und Schalke 04, in FC27 wieder andere; die
    // Reiter hießen trotzdem weiter AEK und Real, während alles andere in
    // dieser Datei (Zeile 238, 379) schon getTeamDisplay benutzt.
    //
    // getTeamShort und nicht getTeamDisplay: hier stehen vier Reiter in einer
    // Reihe. „Dynamo Dresden" wäre dort zu breit, „Dynamo" passt. Die IDs
    // 'aek'/'real' bleiben — sie bezeichnen die Seite, nicht den Verein.
    { id: 'aek', label: getTeamShort('AEK'), logoComponent: <TeamLogo team="aek" size="sm" /> },
    { id: 'real', label: getTeamShort('Real'), logoComponent: <TeamLogo team="real" size="sm" /> },
    { id: 'transactions', label: 'Transaktionen', iconName: 'swap' },
  ];

  if (loading) {
    return <LoadingSpinner message="Lade Finanzen..." />;
  }

  if (financesError && !finances) {
    return (
      <div className="p-4 text-center py-12">
        <div className="text-system-red mb-4 flex justify-center">
          <Icon name="warning" size={28} strokeWidth={2} />
        </div>
        <p className="text-text-muted mb-4">Fehler beim Laden der Finanzen</p>
        <button onClick={refetchFinances} className="btn-primary">Erneut versuchen</button>
      </div>
    );
  }

  const aekFinances = getTeamFinances('AEK');
  const realFinances = getTeamFinances('Real');
  const totalCapital = calculateTotalCapital();

  const { matchGroups, nonMatchTransactions } = groupTransactionsByMatch();

  // Dedicated single-team view: hero stat card + the team's recent transactions
  const renderTeamFinanceView = (team) => {
    const fin = getTeamFinances(team);
    const isAek = team === 'AEK';
    const accent = isAek ? 'text-system-blue' : 'text-system-red';
    const accentBg = isAek ? 'bg-system-blue/12' : 'bg-system-red/12';
    const squadValue = getTeamSquadValue(team);
    const total = fin.balance + squadValue * 1000000;
    const txns = getTeamTransactions(team);

    return (
      <>
        {/* Hero card */}
        <div className="modern-card mb-4">
          <div className="flex items-center gap-3 mb-4">
            <span className={`w-12 h-12 rounded-xl ${accentBg} flex items-center justify-center`}>
              <TeamLogo team={team.toLowerCase()} size="md" />
            </span>
            <div>
              <h3 className={`font-bold ${accent}`}>{getTeamDisplay(team)}</h3>
              <div className="text-xs text-text-muted">Kontostand</div>
            </div>
          </div>
          <div className={`text-3xl font-bold ${getAmountColorClass(fin.balance)} mb-4`}>{formatCurrency(fin.balance)}</div>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-bg-tertiary rounded-xl p-3 text-center">
              <div className={`font-bold text-sm ${accent}`}>{formatPlayerValue(squadValue)}</div>
              <div className="text-[11px] text-text-tertiary mt-0.5">Kaderwert</div>
            </div>
            <div className="bg-bg-tertiary rounded-xl p-3 text-center">
              <div className={`font-bold text-sm ${(fin.debt || 0) > 0 ? 'text-system-red' : 'text-text-secondary'}`}>{formatCurrency(fin.debt || 0)}</div>
              <div className="text-[11px] text-text-tertiary mt-0.5">Schulden</div>
            </div>
            <div className="bg-bg-tertiary rounded-xl p-3 text-center">
              <div className="font-bold text-sm text-text-primary">{Math.abs(total) >= 1e6 ? formatPlayerValue(total / 1e6) : formatCurrency(total)}</div>
              <div className="text-[11px] text-text-tertiary mt-0.5">Gesamt</div>
            </div>
          </div>
        </div>

        {/* Recent transactions for this team */}
        <div className="modern-card p-0 overflow-hidden mb-6">
          <div className="p-4 border-b border-border-light flex items-center justify-between">
            <h3 className="karten-titel">Letzte Transaktionen</h3>
            <span className="text-xs text-text-tertiary">{txns.length}</span>
          </div>
          {txns.length > 0 ? (
            <div className="divide-y divide-border-light">
              {txns.slice(0, 12).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {(() => {
                      const v = getTransactionVisual(t.type);
                      return (
                        <span className={`flex-shrink-0 w-8 h-8 rounded-full bg-bg-tertiary flex items-center justify-center ${v.tone}`}>
                          <Icon name={v.icon} size={16} strokeWidth={2.2} />
                        </span>
                      );
                    })()}
                    {/* flex-1: ohne das bekam der Textblock nur seine
                        Mindestbreite, und "Spieler des Spiels Bonus" war bei
                        162 von 165px abgeschnitten — drei Pixel, aber der
                        Betrag rechts hat feste Breite und daneben war Platz.
                        Der Zweck ist frei formulierter Text aus der
                        Erfassung, den kann man nicht kuerzen. */}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-text-primary truncate">{zweck(t)}</div>
                      <div className="text-caption1 text-text-muted num-tabular">{t.date ? new Date(t.date).toLocaleDateString('de-DE') : t.type}</div>
                    </div>
                  </div>
                  <div className={`stat-display text-[15px] whitespace-nowrap ${(t.amount || 0) >= 0 ? 'text-system-green' : 'text-system-red'}`}>
                    {(t.amount || 0) > 0 ? '+' : ''}{formatCurrency(t.amount || 0)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-text-muted">
              <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center">
                <Icon name="swap" size={24} strokeWidth={1.6} />
              </div>
              <p className="text-sm">Noch keine Transaktionen</p>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="p-4 pb-24 mobile-safe-bottom">

      {/* Ganz oben, weil es die Frage nach jedem Abend ist. Die Zahl gab es
          schon in finances.debt, sie stand aber nur als zwei getrennte
          Schulden-Kacheln in der Analyse-Ansicht — man musste selbst
          subtrahieren, und abhaken ging gar nicht. */}
      <OffeneRechnung
        aekFinances={aekFinances}
        realFinances={realFinances}
        onChange={refetchFinances}
      />

      {/* Horizontal Navigation */}
      <HorizontalNavigation
        views={views}
        selectedView={currentView}
        onViewChange={setCurrentView}
      />

      {/* Conditional Content Based on currentView */}
      {currentView === 'transactions' ? (
        (() => {
          const filtered = getFilteredTransactions();
          const visible = txShowAll ? filtered : filtered.slice(0, TX_PREVIEW_COUNT);
          return (
            <div className="space-y-3">
              {/* Header row with a discreet filter toggle */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="karten-titel">Transaktionen</h3>
                  <p className="text-xs text-text-tertiary">
                    {filtered.length} {filtered.length === 1 ? 'Buchung' : 'Buchungen'}
                    {txFiltersActive ? ' (gefiltert)' : ''}
                  </p>
                </div>
                <button
                  onClick={() => setTxFiltersOpen((o) => !o)}
                  aria-expanded={txFiltersOpen}
                  className={`flex-shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    txFiltersActive || txFiltersOpen
                      ? 'bg-system-blue/12 text-system-blue'
                      : 'bg-bg-tertiary text-text-secondary'
                  }`}
                >
                  <Icon name="filter" size={16} strokeWidth={2.2} />
                  <span>Filter</span>
                  {txFiltersActive && <span className="w-1.5 h-1.5 rounded-full bg-system-blue" />}
                </button>
              </div>

              {/* Collapsible filter panel — hidden by default */}
              {txFiltersOpen && (
                <div className="modern-card space-y-3 animate-mobile-slide-in">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary">
                      <Icon name="search" size={16} strokeWidth={2} />
                    </span>
                    <input
                      type="text"
                      value={txFilters.search}
                      onChange={(e) => setTxFilters((f) => ({ ...f, search: e.target.value }))}
                      placeholder="Suche nach Info oder Typ…"
                      className="form-input !pl-10"
                    />
                  </div>
                  <div>
                    <div className="section-label mb-1.5">Team</div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'all', label: 'Alle' },
                        { id: 'AEK', label: getTeamDisplay('AEK') },
                        { id: 'Real', label: getTeamDisplay('Real') },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setTxFilters((f) => ({ ...f, team: opt.id }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            txFilters.team === opt.id ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {transactionTypes.length > 0 && (
                    <div>
                      <div className="section-label mb-1.5">Typ</div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setTxFilters((f) => ({ ...f, type: 'all' }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            txFilters.type === 'all' ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'
                          }`}
                        >
                          Alle
                        </button>
                        {transactionTypes.map((type) => (
                          <button
                            key={type}
                            onClick={() => setTxFilters((f) => ({ ...f, type }))}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              txFilters.type === type ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'
                            }`}
                          >
                            <Icon name={getTransactionVisual(type).icon} size={13} strokeWidth={2.2} />{type}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {txFiltersActive && (
                    <button
                      onClick={() => setTxFilters({ team: 'all', type: 'all', search: '' })}
                      className="text-xs text-system-red font-medium"
                    >
                      Filter zurücksetzen
                    </button>
                  )}
                </div>
              )}

              {/* Transactions List */}
              <div className="modern-card p-0 overflow-hidden">
                <div className="divide-y divide-border-light">
                  {visible.map((transaction) => (
                    <div key={transaction.id} className="flex items-center justify-between gap-3 p-3 hover:bg-bg-tertiary/40 transition-colors">
                      {/* flex-1: ohne das nahm der Textblock nur seine
                          Mindestbreite (209 von 333px), und der Zweck
                          "Spieler des Spiels Bonus" war bei 162 von 165px
                          abgeschnitten. Der Zweck ist frei formulierter Text
                          aus der Erfassung — kuerzen geht nicht. */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {(() => { const v = getTransactionVisual(transaction.type); return (
                          <span className={`flex-shrink-0 w-8 h-8 rounded-full bg-bg-tertiary flex items-center justify-center ${v.tone}`}>
                            <Icon name={v.icon} size={16} strokeWidth={2.2} />
                          </span>
                        ); })()}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-text-primary truncate">
                            {zweck(transaction)}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-text-muted mt-0.5">
                            <span className={`font-medium ${transaction.team === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>
                              {getTeamDisplay(transaction.team)}
                            </span>
                            <span>·</span>
                            <span className="truncate">{new Date(transaction.date).toLocaleDateString('de-DE')}</span>
                          </div>
                        </div>
                      </div>
                      <div className={`font-bold text-sm whitespace-nowrap ${
                        (transaction.amount || 0) >= 0 ? 'text-system-green' : 'text-system-red'
                      }`}>
                        {(transaction.amount || 0) > 0 ? '+' : ''}{formatCurrency(transaction.amount || 0)}
                      </div>
                    </div>
                  ))}
                  {filtered.length === 0 && (
                    <div className="p-8 text-center text-text-muted">
                      <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center">
                        <Icon name="swap" size={28} strokeWidth={1.6} />
                      </div>
                      <p className="text-sm">{txFiltersActive ? 'Keine Treffer für diese Filter' : 'Keine Transaktionen gefunden'}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Show all / show less toggle */}
              {filtered.length > TX_PREVIEW_COUNT && (
                <button
                  onClick={() => setTxShowAll((s) => !s)}
                  className="w-full py-2.5 rounded-xl bg-bg-tertiary text-text-secondary text-sm font-medium"
                >
                  {txShowAll ? 'Weniger anzeigen' : `Alle ${filtered.length} anzeigen`}
                </button>
              )}
            </div>
          );
        })()
      ) : currentView === 'aek' ? (
        <>
          {renderTeamFinanceView('AEK')}
        </>
      ) : currentView === 'real' ? (
        <>
          {renderTeamFinanceView('Real')}
        </>
      ) : (
        <>
          {/* Der Verlauf ganz oben in der Uebersicht: die Frage "geht es
              bergauf oder bergab" beantwortet keine Momentaufnahme. */}
          <FinanzVerlaufKarte transactions={transactions} finances={finances} />

          {/* Die beiden Seiten als Kräfteverhältnis.
              Hier standen zwei halbbreite Spalten mit Wappen, Namen,
              Kontostand, Kaderwert und Schulden. Zwei Dinge stimmten daran
              nicht:

              * Die Schulden-Spalte wiederholte, was die offene Rechnung
                direkt darüber schon in einem Satz sagt — und zwar besser,
                weil sie die Differenz nennt statt zwei Zahlen, die man selbst
                verrechnen muss. Sie ist raus.
              * Vergleichen musste man quer über die Trennlinie zwischen den
                Spalten, also genau über die Stelle, an der ein Balken die
                Antwort schon gibt. */}
          <div className="modern-card p-4 mb-4">
            <div className="text-footnote font-semibold text-text-muted mb-1">Wer steht wie da</div>
            <div className="divide-y divide-border-light">
              <Kraefteverhaeltnis
                label="Kontostand" zusatz="Bargeld"
                aek={aekFinances.balance} real={realFinances.balance}
                anzeige={(n) => formatCurrency(n)}
                aekName={getTeamDisplay('AEK')} realName={getTeamDisplay('Real')} />
              <Kraefteverhaeltnis
                label="Kaderwert" zusatz="heutige Marktwerte"
                aek={getTeamSquadValue('AEK')} real={getTeamSquadValue('Real')}
                anzeige={(n) => formatPlayerValue(n)}
                aekName={getTeamDisplay('AEK')} realName={getTeamDisplay('Real')} />
            </div>
          </div>

      {/* Total capital banner */}
      <div className="modern-card mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-system-green/12 text-system-green flex items-center justify-center">
            <Icon name="wallet" size={20} strokeWidth={2} />
          </span>
          <div>
            <div className="text-xs text-text-muted">Gesamtkapital</div>
            <div className="text-[11px] text-text-tertiary">Bargeld + Kaderwerte</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold text-text-primary">{formatCurrency(totalCapital)}</div>
          <div className="text-[11px] text-text-tertiary">davon Bargeld: {formatCurrency(aekFinances.balance + realFinances.balance)}</div>
        </div>
      </div>

      {/* Karte "Daten · Sichern & wiederherstellen" entfernt: Export/Import
          liegt im Admin-Bereich unter System und deckt dort Spieler, Spiele
          UND Transaktionen ab — hier stand nur ein zweiter Einstieg in
          dieselbe Funktion. */}

      {/* Match-grouped Transactions */}
      <div className="mb-6">
        <h3 className="karten-titel mb-4">
          Match-Transaktionen
        </h3>
        
        {matchGroups.length > 0 ? (
          <div className="space-y-3">
            {matchGroups.map(({ match, transactions: matchTransactions }) => {
              const expanded = getExpandedSet(matchGroups);
              const isCollapsed = !expanded.has(match.id);
              const aekNet = getMatchNetChange(matchTransactions, 'AEK');
              const realNet = getMatchNetChange(matchTransactions, 'Real');

              return (
                <div key={match.id} className="modern-card p-0 overflow-hidden">
                  <button
                    onClick={() => toggleMatchTransactions(match.id)}
                    className="w-full p-3 sm:p-4 flex items-center gap-2 cursor-pointer hover:bg-bg-tertiary/40 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
                      <TeamLogo team="aek" size="sm" />
                      <div className="text-center">
                        <div className="text-base font-bold text-text-primary leading-none">
                          {match.goalsa || 0}:{match.goalsb || 0}
                        </div>
                        <div className="text-[10px] text-text-tertiary mt-0.5">
                          {new Date(match.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
                        </div>
                      </div>
                      <TeamLogo team="real" size="sm" />
                    </div>
                    <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                      <div className="text-right text-xs leading-tight min-w-0">
                        <div className={`flex items-center justify-end gap-1 font-semibold ${aekNet >= 0 ? 'text-system-green' : 'text-system-red'}`}>
                          <TeamLogo team="aek" size="xs" />
                          <span className="whitespace-nowrap">{aekNet > 0 ? '+' : ''}{formatCurrency(aekNet)}</span>
                        </div>
                        <div className={`flex items-center justify-end gap-1 font-semibold mt-0.5 ${realNet >= 0 ? 'text-system-green' : 'text-system-red'}`}>
                          <TeamLogo team="real" size="xs" />
                          <span className="whitespace-nowrap">{realNet > 0 ? '+' : ''}{formatCurrency(realNet)}</span>
                        </div>
                      </div>
                      <span className={`flex-shrink-0 text-text-tertiary transition-transform duration-200 ${isCollapsed ? '' : 'rotate-90'}`}>
                        <Icon name="chevronRight" size={18} strokeWidth={2.2} />
                      </span>
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="px-4 pb-4 space-y-2 border-t border-border-light pt-3">
                      {matchTransactions.map((transaction) => (
                        <div key={transaction.id} className="bg-bg-tertiary rounded-xl p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {(() => { const v = getTransactionVisual(transaction.type); return (
                          <span className={`flex-shrink-0 w-8 h-8 rounded-full bg-bg-tertiary flex items-center justify-center ${v.tone}`}>
                            <Icon name={v.icon} size={16} strokeWidth={2.2} />
                          </span>
                        ); })()}
                              <div className="min-w-0">
                                <h5 className="font-medium text-text-primary text-sm truncate">
                                  {zweck(transaction)}
                                </h5>
                                <div className="flex items-center gap-2 text-xs text-text-muted mt-0.5">
                                  <span className={`font-medium ${transaction.team === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>
                                    {getTeamDisplay(transaction.team)}
                                  </span>
                                  <span>·</span>
                                  <span>{transaction.type}</span>
                                </div>
                              </div>
                            </div>
                            <div className={`text-right font-bold text-sm whitespace-nowrap ${transaction.amount >= 0 ? 'text-system-green' : 'text-system-red'}`}>
                              {transaction.amount < 0 ? '-' : '+'}{formatCurrency(Math.abs(transaction.amount || 0))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="modern-card text-center py-8">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-bg-tertiary text-text-tertiary flex items-center justify-center">
              <Icon name="football" size={28} strokeWidth={1.6} />
            </div>
            <h4 className="karten-titel mb-2">
              Keine Match-Transaktionen
            </h4>
            <p className="text-text-muted">
              Es wurden noch keine match-bezogenen Transaktionen erfasst.
            </p>
          </div>
        )}
      </div>

      {/* Non-Match Transactions */}
      {nonMatchTransactions.length > 0 && (
        <div className="mb-6">
          <h3 className="karten-titel mb-4">
            Sonstige Transaktionen
          </h3>
          
          <div className="modern-card p-0 overflow-hidden">
            <div className="p-4 border-b border-border-light flex items-center justify-between">
              <div className="text-sm font-semibold text-text-secondary">Nicht match-bezogene Buchungen</div>
              <div className="text-xs bg-bg-tertiary text-text-secondary px-2 py-1 rounded-full font-medium">
                {nonMatchTransactions.length} Buchung{nonMatchTransactions.length !== 1 ? 'en' : ''}
              </div>
            </div>

            <div className="p-4 space-y-2">
              {(showAllNonMatch ? nonMatchTransactions : nonMatchTransactions.slice(0, NON_MATCH_PREVIEW)).map((transaction) => (
                <div key={transaction.id} className="bg-bg-tertiary rounded-xl p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {(() => { const v = getTransactionVisual(transaction.type); return (
                          <span className={`flex-shrink-0 w-8 h-8 rounded-full bg-bg-tertiary flex items-center justify-center ${v.tone}`}>
                            <Icon name={v.icon} size={16} strokeWidth={2.2} />
                          </span>
                        ); })()}
                      <div className="min-w-0">
                        <h5 className="font-medium text-text-primary text-sm truncate">
                          {zweck(transaction)}
                        </h5>
                        <div className="flex items-center gap-2 text-xs text-text-muted mt-0.5">
                          <span className={`font-medium ${transaction.team === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>
                            {getTeamDisplay(transaction.team)}
                          </span>
                          <span>·</span>
                          <span>{transaction.type}</span>
                        </div>
                      </div>
                    </div>
                    <div className={`text-right font-bold text-sm whitespace-nowrap ${transaction.amount >= 0 ? 'text-system-green' : 'text-system-red'}`}>
                      {transaction.amount < 0 ? '-' : '+'}{formatCurrency(Math.abs(transaction.amount || 0))}
                    </div>
                  </div>
                </div>
              ))}
              {nonMatchTransactions.length > NON_MATCH_PREVIEW && (
                <button
                  onClick={() => setShowAllNonMatch((s) => !s)}
                  className="w-full py-2 rounded-xl bg-bg-secondary text-text-secondary text-sm font-medium mt-1"
                >
                  {showAllNonMatch ? 'Weniger anzeigen' : `Alle ${nonMatchTransactions.length} anzeigen`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Info Cards - Only show on admin page */}
      {showHints && (
        <>
          <div className="mt-6 modern-card bg-system-blue/10 border-system-blue/30">
            <div className="flex items-start">
              <div className="text-system-blue mr-3 flex-shrink-0">
                <Icon name="bulb" size={18} strokeWidth={2} />
              </div>
              <div>
                <h4 className="karten-titel text-system-blue mb-1">Hinweis zu Marktwerten</h4>
                <p className="text-system-blue text-sm">
                  Spieler-Marktwerte werden in der Datenbank in Millionen Euro gespeichert (z.B. 12.5 = 12,5M €).
                  Für die Gesamtkapital-Berechnung werden diese automatisch in Euro umgerechnet.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 modern-card bg-system-blue/10 border-system-blue/30">
            <div className="flex items-start">
              <div className="text-system-blue mr-3 flex-shrink-0">
                <Icon name="bulb" size={18} strokeWidth={2} />
              </div>
              <div>
                <h4 className="karten-titel text-system-blue mb-1">Transaktionen verwalten</h4>
                <p className="text-system-blue text-sm">
                  Um neue Transaktionen hinzuzufügen, nutze den Verwaltungsbereich.
                </p>
              </div>
            </div>
          </div>
        </>
      )}

        </>
      )}
    </div>
  );
}