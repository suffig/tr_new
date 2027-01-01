import { useMemo, useState } from 'react';
import { entferne, erfasse, erfasseSofort, ladeLokal } from '../../../../utils/abende';
import { SPIELE_JE_RUNDE, ausAltemZaehler, laufende, runden, vorn, vorsprung } from '../../../../utils/blackjack';
import { hapticLight } from '../../../../utils/feedback';
import { dezKurz, zahl } from '../../../../utils/zahlen';
import Icon from '../../../icons/Icon';
import TeamLogo from '../../../TeamLogo';
import ZahlFeld from '../../../ZahlFeld';
import { meldeEingetragen } from '../../../rueckgaengig';
import BlackjackAbrechnung from './BlackjackAbrechnung';
import BlackjackVerlauf from './BlackjackVerlauf';
import { TRINKER, euro, plusEuro } from './gemeinsam';

const BETRAEGE = [['Gewinn', 5], ['Blackjack', 7.5], ['Double', 10], ['BJ-Push', 2.5]];
const SCHNELL = [15, 20, 25, 30];
const FLAECHE = { alexander: 'bg-system-blue', philip: 'bg-system-red' };
const uhr = (ts) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
/** „5 €" und „7,50 €": auf den Knoepfen zaehlt jeder Millimeter. */
const kurz = (n) => `${dezKurz(n, 2)} €`;
const ALT = 'bjTracking';
const ladeAlt = () => { try { return JSON.parse(localStorage.getItem(ALT) || 'null'); } catch { return null; } };

/** Blackjack: Stand, Eintragen, Abrechnen und der Verlauf ueber alle Abende. */
export default function Blackjack({ managers, protokollStand }) {
  const log = useMemo(ladeLokal, [protokollStand]);
  const d = useMemo(() => laufende(log), [log]);
  const [betrag, setBetrag] = useState('');
  const [rechnetAb, setRechnetAb] = useState(false);
  const name = { alexander: managers.aek.name, philip: managers.real.name };

  const alleRunden = runden(d.spiele);
  const letzteVoll = alleRunden.at(-1)?.anzahl === SPIELE_JE_RUNDE;
  const aktuelle = letzteVoll ? { nr: alleRunden.length + 1, spiele: [], anzahl: 0 } : alleRunden.at(-1) || { nr: 1, spiele: [], anzahl: 0 };
  const fuehrt = vorn(d);
  const letztes = d.spiele.at(-1);
  const beschreibe = (e) => (Number(e.menge) > 0 ? `${name[e.person]} +${euro(e.menge)}` : 'Unentschieden');

  const trage = (person, menge) => {
    hapticLight();
    const { ereignis } = erfasseSofort({
      person: person || 'alexander', art: 'bj', menge, info: person ? null : { unentschieden: true },
    });
    meldeEingetragen(beschreibe(ereignis), () => { entferne(ereignis); }, { duration: 4000 });
  };
  const eigener = zahl(betrag);
  const gueltig = eigener > 0 && eigener <= 1000;

  return (
    <div className="space-y-3">
      <AlterZaehler ereignisse={log} name={name} />

      <div className="modern-card">
        <div className="grid grid-cols-2 gap-2.5">
          {TRINKER.map((t) => (
            <div key={t.key} className={`${t.team === 'aek' ? 'panel-blue' : 'panel-red'} rounded-2xl p-3 text-center min-w-0`}>
              <div className={`flex items-center justify-center gap-1.5 text-footnote font-semibold ${t.farbe}`}>
                <TeamLogo team={t.team} size="xs" /><span className="truncate">{name[t.key]}</span>
              </div>
              <div key={d[t.key]} className={`zahl-sprung stat-display num-tabular text-[clamp(22px,7.6vw,30px)] leading-tight whitespace-nowrap mt-1 ${t.farbe}`}>
                {euro(d[t.key])}
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-footnote font-semibold text-text-primary mt-3" data-bj-stand>
          {d.anzahl === 0 ? 'Noch kein Spiel. Ein Tipp unten startet.'
            : fuehrt ? `${name[fuehrt]} liegt ${euro(Math.abs(vorsprung(d)))} vorn` : 'Gleichstand'}
        </p>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-caption2 text-text-tertiary whitespace-nowrap">Runde {aktuelle.nr}</span>
          <div className="flex gap-1 flex-1" role="img" aria-label={`${aktuelle.anzahl} von ${SPIELE_JE_RUNDE} Spielen`}>
            {Array.from({ length: SPIELE_JE_RUNDE }, (_, i) => {
              const e = aktuelle.spiele[i];
              return <span key={i} className={`h-2 flex-1 rounded-full ${!e ? 'bg-bg-tertiary' : Number(e.menge) > 0 ? FLAECHE[e.person] : 'bg-text-tertiary'}`} />;
            })}
          </div>
          <span className="text-caption2 text-text-tertiary num-tabular whitespace-nowrap">{d.anzahl} {d.anzahl === 1 ? 'Spiel' : 'Spiele'}</span>
        </div>

        {/* Jede Spalte gehoert einem der beiden, wie oben die Kontostaende. */}
        <div className="grid grid-cols-2 gap-2.5 mt-4">
          {TRINKER.map((t) => (
            <div key={t.key} className="space-y-1.5">
              {BETRAEGE.map(([titel, b]) => (
                <button key={titel} type="button" onClick={() => trage(t.key, b)}
                        aria-label={`${titel} für ${name[t.key]}, ${euro(b)}`}
                        className={`w-full min-h-[2.875rem] px-3 max-[359px]:px-2 rounded-xl flex flex-wrap items-center justify-between content-center gap-x-1 py-1 active:scale-95 transition-transform ${t.knopf}`}>
                  <span className="text-footnote max-[359px]:text-[0.6875rem] font-semibold whitespace-nowrap">{titel}</span>
                  <span className="text-footnote max-[359px]:text-[0.6875rem] font-bold num-tabular whitespace-nowrap">+{kurz(b)}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <button type="button" onClick={() => trage(null, 0)} className="btn-secondary w-full mt-2">Unentschieden</button>

        <details className="mt-2 group">
          <summary className="flex items-center justify-between min-h-[2.75rem] px-1 cursor-pointer list-none text-footnote font-medium text-text-secondary">
            Anderer Betrag
            <Icon name="chevronDown" size={15} strokeWidth={2.4} className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid grid-cols-4 gap-1.5 mb-2">
            {SCHNELL.map((b) => (
              <button key={b} type="button" onClick={() => setBetrag(String(b))} aria-pressed={eigener === b}
                      className={`btn-compact h-11 rounded-xl text-footnote font-semibold num-tabular ${
                        eigener === b ? 'bg-text-primary text-bg-primary' : 'bg-bg-tertiary text-text-secondary'}`}>
                {b} €
              </button>
            ))}
          </div>
          <ZahlFeld wert={betrag} onChange={setBetrag} placeholder="Betrag in Euro" aria-label="Betrag in Euro" className="form-input w-full" />
          <div className="grid grid-cols-2 gap-2.5 mt-2">
            {TRINKER.map((t) => (
              <button key={t.key} type="button" disabled={!gueltig} onClick={() => { trage(t.key, eigener); setBetrag(''); }}
                      className={`min-h-[2.875rem] rounded-xl text-footnote font-semibold disabled:opacity-40 ${t.knopf}`}>
                Für {name[t.key]}
              </button>
            ))}
          </div>
        </details>

        {d.anzahl > 0 && (
          <div className="grid grid-cols-2 gap-2.5 mt-2 pt-3 border-t border-border-light">
            <button type="button" onClick={() => entferne(letztes)}
                    aria-label={`Letztes zurücknehmen: ${beschreibe(letztes)}`} className="btn-secondary min-w-0 px-2">
              <Icon name="undo" size={15} strokeWidth={2.2} className="mr-1.5 flex-shrink-0" /><span className="truncate">Letztes zurück</span>
            </button>
            <button type="button" onClick={() => setRechnetAb(true)} className="btn-primary px-2">Abrechnen</button>
          </div>
        )}
      </div>

      {d.anzahl > 0 && (
        <details className="modern-card group">
          <summary className="flex items-center justify-between cursor-pointer list-none">
            <span className="karten-titel">Runden</span>
            <Icon name="chevronDown" size={15} strokeWidth={2.4} className="text-text-tertiary transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 mt-3">
            {[...alleRunden].reverse().map((r) => (
              <div key={r.nr}>
                <div className="flex items-baseline gap-2 text-footnote mb-1">
                  <span className="font-semibold text-text-primary flex-1">Runde {r.nr}</span>
                  <span className="num-tabular text-system-blue">{plusEuro(r.alexander)}</span>
                  <span className="num-tabular text-system-red">{plusEuro(r.philip)}</span>
                </div>
                {[...r.spiele].reverse().map((e) => (
                  <div key={e.id} className="flex justify-between text-caption1 text-text-secondary py-1">
                    <span>{beschreibe(e)}</span><span className="num-tabular text-text-tertiary">{uhr(e.ts)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}

      <BlackjackVerlauf name={name} protokollStand={protokollStand} />
      {rechnetAb && <BlackjackAbrechnung d={d} name={name} onClose={() => setRechnetAb(false)} />}
    </div>
  );
}

/**
 * Den Zaehler von vor der Umstellung gab es auf jedem Handy einzeln. Deshalb
 * von Hand uebernehmen: automatisch stuende der Abend nachher doppelt da.
 */
function AlterZaehler({ ereignisse, name }) {
  const [alt, setAlt] = useState(ladeAlt);
  const spiele = ausAltemZaehler(alt, ereignisse);
  if (!spiele.length) return null;
  const stand = laufende(spiele);
  const fertig = () => { localStorage.removeItem(ALT); setAlt(null); };
  return (
    <div className="modern-card">
      <h3 className="karten-titel mb-1">Alter Zähler auf diesem Handy</h3>
      <p className="text-footnote text-text-secondary">
        {name.alexander} {euro(stand.alexander)}, {name.philip} {euro(stand.philip)} aus {stand.anzahl} {stand.anzahl === 1 ? 'Spiel' : 'Spielen'}.
        Blackjack läuft jetzt auf beiden Handys gemeinsam. Übernehmt den Stand nur auf einem davon.
      </p>
      <div className="grid grid-cols-2 gap-2.5 mt-3">
        <button type="button" className="btn-secondary"
                onClick={() => { if (window.confirm('Alten Zähler auf diesem Handy löschen?')) fertig(); }}>Verwerfen</button>
        <button type="button" className="btn-primary" onClick={() => { fertig(); spiele.forEach((s) => erfasse(s)); }}>Übernehmen</button>
      </div>
    </div>
  );
}
