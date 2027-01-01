import { useState } from 'react';
import { monatsblatt, tagessieger } from '../utils/kalender';
import { getTeamShort } from '../constants/teams';
import Icon from './icons/Icon';

const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const FLAECHE = { AEK: 'bg-system-blue text-white', Real: 'bg-system-red text-white', keiner: 'bg-text-tertiary text-bg-primary' };
const monatsname = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const lang = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Die gespielten Tage in der Farbe des Siegers. Die Pfeile springen von Monat zu
 * Monat MIT Spielen, leere Monate dazwischen gäbe es nur zu überblättern.
 * @param {Object<string, object[]>} props.nachTag Spiele je „JJJJ-MM-TT"
 */
export default function Spieltagskalender({ nachTag, gewaehlt, onWahl }) {
  const monate = [...new Set(Object.keys(nachTag).map((d) => d.slice(0, 7)))].sort();
  const [wahl, setWahl] = useState(null);
  if (!monate.length) return <p className="text-footnote text-text-tertiary text-center py-4">Noch keine Spiele in diesem Zeitraum.</p>;

  const monat = monate.includes(wahl) ? wahl : monate.at(-1);
  const stelle = monate.indexOf(monat);
  const tage = Object.keys(nachTag).filter((d) => d.startsWith(monat));
  const siege = { AEK: 0, Real: 0, keiner: 0 };
  tage.forEach((d) => { siege[tagessieger(nachTag[d]) ?? 'keiner'] += 1; });

  const pfeil = (ziel, icon, text) => (
    <button type="button" onClick={() => setWahl(monate[ziel])} disabled={!monate[ziel]} aria-label={text}
            className="w-11 h-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center disabled:opacity-30">
      <Icon name="chevronRight" size={17} strokeWidth={2.4} className={icon} />
    </button>
  );

  return (
    <div data-kalender>
      <div className="flex items-center justify-between gap-2 mb-2">
        {pfeil(stelle - 1, 'rotate-180', 'Früherer Monat mit Spielen')}
        <span className="text-callout font-semibold text-text-primary" aria-live="polite">{monatsname(monat)}</span>
        {pfeil(stelle + 1, '', 'Späterer Monat mit Spielen')}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {TAGE.map((t) => <span key={t} className="text-caption2 text-text-tertiary py-1">{t}</span>)}
        {monatsblatt(monat).flat().map((d, i) => {
          const spiele = d && nachTag[d];
          if (!d) return <span key={`leer-${i}`} />;
          if (!spiele) return <span key={d} className="h-11 flex items-center justify-center text-footnote text-text-tertiary num-tabular">{Number(d.slice(8))}</span>;
          const sieger = tagessieger(spiele);
          const n = `${spiele.length} ${spiele.length === 1 ? 'Spiel' : 'Spiele'}`;
          return (
            <button key={d} type="button" onClick={() => onWahl(d === gewaehlt ? null : d)} aria-pressed={d === gewaehlt}
                    aria-label={`${lang(d)}: ${n}, ${sieger ? `${getTeamShort(sieger)} vorn` : 'Gleichstand'}`}
                    className={`btn-compact h-11 w-full min-w-0 rounded-xl flex flex-col items-center justify-center leading-none num-tabular ${
                      FLAECHE[sieger ?? 'keiner']} ${d === gewaehlt ? 'ring-2 ring-offset-2 ring-text-primary ring-offset-bg-primary' : ''}`}>
              <span className="text-footnote font-bold">{Number(d.slice(8))}</span>
              <span className="text-[0.625rem] mt-0.5 opacity-90">{spiele.length}×</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-caption1 text-text-secondary">
        {[['AEK', 'bg-system-blue'], ['Real', 'bg-system-red'], ['keiner', 'bg-text-tertiary']]
          .filter(([k]) => siege[k] > 0).map(([k, farbe]) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${farbe}`} />
              {siege[k]}× {k === 'keiner' ? 'Gleichstand' : getTeamShort(k)}
            </span>
          ))}
        <span className="text-text-tertiary">Tag antippen für Einzelheiten</span>
      </div>
    </div>
  );
}
