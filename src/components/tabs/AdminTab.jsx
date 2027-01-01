import { useEffect, useRef, useState } from 'react';
import Icon from '../icons/Icon';
import { getTeamShort } from '../../constants/teams';
import { useIchBin } from '../../hooks/useIchBin';
import { aendereEntwuerfe, ladeEntwuerfe } from '../../utils/entwuerfe';
import { hasStoredLiveMatch } from '../admin/LiveMatchModal';
import SperreFormular from '../admin/SperreFormular';
import SpielerFormular from '../admin/SpielerFormular';
import BuchungFormular from '../admin/BuchungFormular';
import AddMatchTab from './admin/AddMatchTab';
import Ansichtswechsel from '../Ansichtswechsel';
import Wischzeile from '../Wischzeile';
import DatenTab from './admin/DatenTab';
import DuellTeamsTab from './admin/DuellTeamsTab';
import SaisonenTab from './admin/SaisonenTab';
import PersonenTab from './admin/PersonenTab';
import SicherungTab from './admin/SicherungTab';
import PushTab from './admin/PushTab';

const SEITEN = {
  daten: { titel: 'Einträge', icon: 'search', hinweis: 'Suchen, ändern und löschen' },
  papierkorb: { titel: 'Papierkorb', icon: 'undo', hinweis: 'Gelöschtes zurückholen' },
  duell: { titel: 'Duell-Teams', icon: 'star', hinweis: 'Sterne ändern, Teams entfernen' },
  saisons: { titel: 'Saisons und Vereine', icon: 'calendar', hinweis: 'Namen, Wappen, neue Saison' },
  personen: { titel: 'Personen', icon: 'user', hinweis: 'Alter und Gewicht für Promille' },
  sicherung: { titel: 'Datensicherung', icon: 'save', hinweis: 'Alles als Datei, auch zurück' },
  push: { titel: 'Push einrichten', icon: 'bell', hinweis: 'Meldungen bei geschlossener App' },
};

function Liste({ titel, seiten, onWahl }) {
  return (
    <section>
      <h2 className="section-label">{titel}</h2>
      <div className="modern-card p-0 overflow-hidden divide-y divide-separator">
        {seiten.map((id) => (
          <button key={id} type="button" onClick={() => onWahl(id)}
                  className="w-full min-h-[3.75rem] px-4 py-2 flex items-center gap-3 text-left active:bg-bg-tertiary/50">
            <Icon name={SEITEN[id].icon} size={20} strokeWidth={2} className="text-text-secondary flex-shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-text-primary">{SEITEN[id].titel}</span>
              <span className="block text-footnote text-text-tertiary">{SEITEN[id].hinweis}</span>
            </span>
            <Icon name="chevronRight" size={16} strokeWidth={2.4} className="text-text-tertiary flex-shrink-0" />
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * Verwaltung: eine Übersicht, von der aus alles einen Tipp entfernt ist.
 * Eintragen öffnet das Formular sofort, der Rest eine eigene Seite.
 */
export default function AdminTab({ viewRequest }) {
  const { bekannt, istAdmin } = useIchBin();
  const [seite, setSeite] = useState(null);
  // null | { art: 'formular'|'live'|'bearbeiten'|'spieler'|'buchung'|'sperre', entwurf? }
  const [eingabe, setEingabe] = useState(null);
  const [entwuerfe, setEntwuerfe] = useState(ladeEntwuerfe);
  const oben = useRef(null);

  // Tipp auf "Spiel eintragen" auf der Startseite: gleich das Formular.
  useEffect(() => {
    if (viewRequest?.view === 'spiel') setEingabe({ art: 'formular' });
  }, [viewRequest]);

  const gehe = (ziel) => {
    setSeite(ziel);
    oben.current?.closest('main')?.scrollTo({ top: 0 });
  };
  const fertig = () => { setEingabe(null); setEntwuerfe(ladeEntwuerfe()); };
  const bearbeite = (spiel) => {
    try { sessionStorage.setItem('fusta_edit_match', JSON.stringify(spiel)); } catch { return; }
    setEingabe({ art: 'bearbeiten' });
  };
  const verwerfe = (d) => {
    if (window.confirm('Diesen Entwurf verwerfen?')) setEntwuerfe(aendereEntwuerfe((l) => l.filter((x) => x.id !== d.id)));
  };

  if (!bekannt || !istAdmin) return null;

  const kachel = (art, icon, text) => (
    <button type="button" onClick={() => setEingabe({ art })}
            className="modern-card p-3 min-h-[3.5rem] flex items-center gap-2.5 text-left text-sm font-semibold text-text-primary active:bg-bg-tertiary/50">
      <Icon name={icon} size={20} strokeWidth={2} className="text-text-secondary flex-shrink-0" />{text}
    </button>
  );
  const art = eingabe?.art;

  return (
    <div ref={oben}>
      <Ansichtswechsel wert={seite}>
      {seite ? (
        <>
          <div className="px-2 pt-2 flex items-center gap-1">
            <button type="button" onClick={() => gehe(null)} aria-label="Zurück zur Verwaltung"
                    className="w-11 h-11 flex items-center justify-center text-system-blue">
              <Icon name="chevronRight" size={22} strokeWidth={2.4} className="rotate-180" />
            </button>
            <h1 className="text-lg font-bold text-text-primary">{SEITEN[seite].titel}</h1>
          </div>
          {seite === 'daten' && <DatenTab key="daten" onBearbeiten={bearbeite} />}
          {seite === 'papierkorb' && <DatenTab key="papierkorb" start="papierkorb" onBearbeiten={bearbeite} />}
          {seite === 'duell' && <DuellTeamsTab />}
          {seite === 'saisons' && <SaisonenTab />}
          {seite === 'personen' && <PersonenTab />}
          {seite === 'sicherung' && <SicherungTab />}
          {seite === 'push' && <PushTab />}
        </>
      ) : (
        <div className="p-4 pb-24 mobile-safe-bottom space-y-6">
          <section>
            <h2 className="section-label">Eintragen</h2>
            <button type="button" onClick={() => setEingabe({ art: 'formular' })}
                    className="btn-brand w-full min-h-[3.25rem] inline-flex items-center justify-center gap-2 mb-2">
              <Icon name="plus" size={18} strokeWidth={2.4} />Spiel
            </button>
            <div className="grid grid-cols-2 gap-2">
              {kachel('live', 'play', hasStoredLiveMatch() ? 'Live fortsetzen' : 'Live-Spiel')}
              {kachel('buchung', 'euro', 'Buchung')}
              {kachel('sperre', 'ban', 'Sperre')}
              {kachel('spieler', 'user', 'Spieler')}
            </div>
          </section>

          {entwuerfe.length > 0 && (
            <section>
              <h2 className="section-label">Angefangene Spiele</h2>
              <div className="modern-card p-0 overflow-hidden divide-y divide-separator">
                {entwuerfe.map((d) => (
                  <Wischzeile key={d.id} links={{ text: 'Verwerfen', icon: 'trash', tun: () => verwerfe(d) }}>
                  <div className="flex items-center pr-2">
                    <button type="button" onClick={() => setEingabe({ art: 'formular', entwurf: d })} className="flex-1 min-w-0 min-h-[3.75rem] px-4 py-2 text-left">
                      <span className="block text-sm font-medium text-text-primary">
                        {getTeamShort('AEK')} {d.formData?.goalsa ?? 0}:{d.formData?.goalsb ?? 0} {getTeamShort('Real')}
                      </span>
                      <span className="block text-footnote text-text-tertiary">
                        {d.formData?.date ? `Spiel vom ${new Date(d.formData.date).toLocaleDateString('de-DE')}` : 'Ohne Datum'}, nur auf diesem Gerät
                      </span>
                    </button>
                    <button type="button" onClick={() => verwerfe(d)} aria-label="Entwurf verwerfen" className="w-11 h-11 flex items-center justify-center text-system-red flex-shrink-0">
                      <Icon name="trash" size={18} strokeWidth={2} />
                    </button>
                  </div>
                  </Wischzeile>
                ))}
              </div>
            </section>
          )}

          <Liste titel="Ansehen und ändern" seiten={['daten', 'papierkorb', 'duell']} onWahl={gehe} />
          <Liste titel="Einstellungen" seiten={['saisons', 'personen', 'sicherung', 'push']} onWahl={gehe} />
        </div>
      )}
      </Ansichtswechsel>

      {['formular', 'live', 'bearbeiten'].includes(art) && (
        <AddMatchTab startModus={art === 'bearbeiten' ? null : art} entwurf={eingabe.entwurf} onBeendet={fertig} />
      )}
      {art === 'spieler' && <SpielerFormular onClose={fertig} />}
      {art === 'buchung' && <BuchungFormular onClose={fertig} />}
      {art === 'sperre' && <SperreFormular onClose={fertig} />}
    </div>
  );
}
