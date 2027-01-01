import { useState, useEffect } from 'react';
import Ansichtswechsel from '../Ansichtswechsel';
import HorizontalNavigation from '../HorizontalNavigation';
import MatchesTab from './MatchesTab';
import KaderTab from './KaderTab';
import BansTab from './BansTab';
import Saisonwechsel from './kader/Saisonwechsel';
import MarktwertVerlauf from './kader/MarktwertVerlauf';
import Transferliste from './kader/Transferliste';

// Sammel-Tab "Spiele": alles zum laufenden Spielbetrieb an einer Stelle —
// die Spiele selbst, wer im Kader steht und wer gesperrt ist. Vorher waren das
// drei eigene Eintraege in der unteren Leiste, obwohl man beim Erfassen eines
// Spieltags ohnehin zwischen ihnen springt.
const VIEWS = [
  { id: 'spiele', label: 'Spiele', iconName: 'football', hinweis: 'Alle Begegnungen und ihre Ergebnisse' },
  { id: 'kader', label: 'Kader', iconName: 'users', hinweis: 'Wer bei welchem Team steht' },
  { id: 'sperren', label: 'Sperren', iconName: 'ban', hinweis: 'Wer aussetzen muss und wie lange' },
  // Werte ueber alle Saisons — gehoert zum Kader, nicht in die Statistik:
  // die Frage ist "was war unser Kader wert", nicht "wie lief die Saison".
  { id: 'werte', label: 'Werte', iconName: 'euro', hinweis: 'Kaderwert und Spielerwerte über alle Saisons' },
  // Wer wann zu wem gewechselt ist. Die einzelnen Wechsel stehen auf den
  // Spielerkarten — hier der Blick ueber alle, samt Preisen.
  { id: 'transfers', label: 'Transfers', iconName: 'swap', hinweis: 'Alle Wechsel mit Datum und Preis' },
  // Der Saisonwechsel erzeugt den Kader der naechsten Saison — gehoert
  // deshalb hierher und nicht in den Admin-Bereich.
  { id: 'draft', label: 'Saison', iconName: 'dice', hinweis: 'Alte Saison abschließen, neue anlegen, Kader draften' },
];

const KEY = 'fusta_spielbetrieb_view';

const gueltig = (v) => !!v && VIEWS.some((x) => x.id === v);

export default function SpielbetriebTab({ viewRequest, ...props }) {
  // `viewRequest` erlaubt es, gezielt in eine Unteransicht zu springen
  // (z. B. aus dem Profil-Schnellzugriff "Kader"). Ohne Anfrage merkt sich der
  // Bereich die zuletzt benutzte Ansicht.
  const [view, setView] = useState(() => {
    if (gueltig(viewRequest?.view)) return viewRequest.view;
    try { return localStorage.getItem(KEY) || 'spiele'; } catch { return 'spiele'; }
  });
  // Auch reagieren, wenn der Bereich schon offen ist — dann gibt es kein
  // Remount, das die Anfrage von allein aufgreifen wuerde.
  useEffect(() => {
    if (gueltig(viewRequest?.view)) setView(viewRequest.view);
  }, [viewRequest]);
  useEffect(() => { try { localStorage.setItem(KEY, view); } catch { /* ignore */ } }, [view]);

  return (
    <div>
      <div className="px-4 pt-4">
        <HorizontalNavigation views={VIEWS} selectedView={view} onViewChange={setView} className="!mb-0" />
      </div>
      <Ansichtswechsel wert={view}>
      {view === 'spiele' && <MatchesTab {...props} />}
      {view === 'kader' && <KaderTab {...props} />}
      {view === 'sperren' && <BansTab {...props} />}
      {view === 'werte' && <div className="p-4 pb-24 mobile-safe-bottom"><MarktwertVerlauf /></div>}
      {view === 'transfers' && <div className="p-4 pb-24 mobile-safe-bottom"><Transferliste /></div>}
      {view === 'draft' && <div className="p-4 pb-24 mobile-safe-bottom"><Saisonwechsel /></div>}
      </Ansichtswechsel>
    </div>
  );
}
