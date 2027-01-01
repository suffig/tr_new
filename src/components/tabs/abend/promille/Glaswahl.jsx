import { useState } from 'react';
import { GRENZEN, glasText, ladeGlas, menge, merkeGlas, staerke } from '../../../../utils/glas';
import { alsText, zahl } from '../../../../utils/zahlen';
import Icon from '../../../icons/Icon';
import ZahlFeld from '../../../ZahlFeld';

const ARTEN = [
  { art: 'bier', titel: 'Bier', ml: [330, 500, 1000], prozent: [4.9, 5, 5.5], einheit: 'ml' },
  { art: 'schnaps', titel: 'Schnaps und Shots', ml: [20, 40], prozent: [20, 38, 40], einheit: 'ml' },
];

function Reihe({ werte, aktuell, zeige, grenzen, einheit, name, onWahl }) {
  const eigen = !werte.includes(aktuell);
  const [text, setText] = useState(eigen ? alsText(aktuell) : '');
  const getippt = (t) => {
    setText(t);
    const n = zahl(t);
    if (n != null && n >= grenzen[0] && n <= grenzen[1]) onWahl(n);
  };
  const falsch = text !== '' && !(zahl(text) >= grenzen[0] && zahl(text) <= grenzen[1]);
  return (
    <>
      <div className="flex gap-1.5">
        {werte.map((w) => (
          <button key={w} type="button" aria-pressed={aktuell === w} onClick={() => { setText(''); onWahl(w); }}
                  className={`btn-compact flex-1 h-11 rounded-xl text-footnote font-semibold num-tabular ${
                    aktuell === w ? 'bg-text-primary text-bg-primary' : 'bg-bg-tertiary text-text-secondary'}`}>
            {zeige(w)}
          </button>
        ))}
        <span className="relative w-24 flex-shrink-0">
          <ZahlFeld wert={text} onChange={getippt} placeholder="eigene" aria-label={`${name}, eigener Wert in ${einheit}`}
                    className={`form-input w-full h-11 !pr-8 !py-0 text-base ${falsch ? '!border-system-red' : ''}`} />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-caption2 text-text-tertiary pointer-events-none">{einheit}</span>
        </span>
      </div>
      {falsch && <p className="text-caption1 text-system-red mt-1">Zwischen {grenzen[0]} und {grenzen[1]} {einheit}.</p>}
    </>
  );
}

/** Welches Glas die Eintrag-Knöpfe meinen. Gilt für neue Getränke auf diesem Handy. */
export default function Glaswahl({ glas, onGlas }) {
  const setze = (art, feld, wert) => {
    const neu = { ...ladeGlas(), [art]: { ...ladeGlas()[art], [feld]: wert } };
    merkeGlas(neu);
    onGlas(neu);
  };
  return (
    <details className="modern-card mt-3 p-4 group">
      <summary className="flex items-center gap-2 cursor-pointer list-none">
        <span className="min-w-0 flex-1">
          <span className="block text-footnote font-semibold text-text-primary">Gläser anpassen</span>
          <span className="block text-caption2 text-text-tertiary truncate">Bier {glasText(glas.bier)}, Schnaps {glasText(glas.schnaps)}</span>
        </span>
        <Icon name="chevronDown" size={15} strokeWidth={2.4} className="text-text-tertiary transition-transform group-open:rotate-180" />
      </summary>
      {ARTEN.map((a) => (
        <div key={a.art} className="mt-4 space-y-1.5">
          <div className="text-caption1 font-semibold text-text-secondary">{a.titel}</div>
          <Reihe werte={a.ml} aktuell={glas[a.art].ml} zeige={menge} grenzen={GRENZEN[a.art].ml} einheit="ml"
                 name={`${a.titel}: Größe`} onWahl={(w) => setze(a.art, 'ml', w)} />
          <Reihe werte={a.prozent} aktuell={glas[a.art].prozent} zeige={staerke} grenzen={GRENZEN[a.art].prozent} einheit="%"
                 name={`${a.titel}: Stärke`} onWahl={(w) => setze(a.art, 'prozent', w)} />
        </div>
      ))}
      <p className="text-caption2 text-text-tertiary mt-3">
        Gilt ab dem nächsten Getränk, für beide Spieler und nur auf diesem Handy. Shots haben ihre Stärke am Knopf.
      </p>
    </details>
  );
}
