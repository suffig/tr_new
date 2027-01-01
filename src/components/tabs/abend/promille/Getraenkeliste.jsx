import { useState } from 'react';
import toast from 'react-hot-toast';
import { aendereZeit, entferne, erfasse, logischesDatum, uhrzeitAmAbend } from '../../../../utils/abende';
import { ladeAbschluesse } from '../../../../utils/abendAbschluss';
import { glasText } from '../../../../utils/glas';
import { getraenke, glasVon } from '../../../../utils/promille';
import Icon from '../../../icons/Icon';
import { meldeEingetragen } from '../../../rueckgaengig';
import Wischzeile, { Wischhinweis } from '../../../Wischzeile';
import { TRINKER } from './gemeinsam';

const WAS = { bier: 'Bier', shot20: 'Shot', shot40: 'Shot', schnaps: 'Schnaps' };
const uhr = (ts) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Warum eine Uhrzeit nicht geht, oder null. */
function einwand(datum, ts) {
  if (ts.getTime() > Date.now()) return 'Diese Uhrzeit liegt noch in der Zukunft.';
  const zu = ladeAbschluesse()[datum]?.am;
  return zu && ts <= new Date(zu) ? `Der Abend wurde um ${uhr(zu)} Uhr abgeschlossen. Nur spätere Uhrzeiten zählen.` : null;
}

/** Die Getränke des Abends, neueste zuerst. Die Uhrzeit lässt sich antippen. */
export default function Getraenkeliste({ ereignisse, managers }) {
  const [offen, setOffen] = useState(null);
  const liste = getraenke(ereignisse).reverse();
  if (!liste.length) return null;
  const heute = logischesDatum();

  const speichere = (e, hhmm) => {
    setOffen(null);
    if (!hhmm || hhmm === uhr(e.ts)) return;
    const ts = uhrzeitAmAbend(e.datum, hhmm);
    const grund = einwand(e.datum, ts);
    if (grund) { toast.error(grund); return; }
    aendereZeit(e, ts);
    meldeEingetragen(`${WAS[e.art]} auf ${hhmm} Uhr gesetzt`, () => aendereZeit(e, e.ts));
  };
  const loesche = (e) => {
    entferne(e);
    meldeEingetragen(`${WAS[e.art]} um ${uhr(e.ts)} gelöscht`, () => erfasse(e));
  };

  return (
    <details className="modern-card mt-3 p-4 group" data-getraenke>
      <summary className="flex items-center gap-2 cursor-pointer list-none">
        <span className="min-w-0 flex-1">
          <span className="block text-footnote font-semibold text-text-primary">Getränke und Uhrzeiten</span>
          <span className="block text-caption2 text-text-tertiary">{liste.length} {liste.length === 1 ? 'Eintrag' : 'Einträge'}, Uhrzeit antippen zum Ändern</span>
        </span>
        <Icon name="chevronDown" size={15} strokeWidth={2.4} className="text-text-tertiary transition-transform group-open:rotate-180" />
      </summary>
      <div className="divide-y divide-border-light mt-2">
        {liste.map((e) => {
          const t = TRINKER.find((x) => x.key === e.person) || TRINKER[0];
          const wer = managers[t.team].name;
          return (
            <Wischzeile key={e.id} links={{ text: 'Löschen', icon: 'trash', tun: () => loesche(e) }}
                        rechts={offen === e.id ? null : { text: 'Uhrzeit', icon: 'clock', tun: () => setOffen(e.id) }}>
            <div className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1">
                <span className={`block text-footnote font-semibold truncate ${t.farbe}`}>{wer}</span>
                <span className="block text-caption2 text-text-tertiary truncate">
                  {WAS[e.art]}, {glasText(glasVon(e))}{e.datum !== heute ? `, ${e.datum.slice(8)}.${e.datum.slice(5, 7)}.` : ''}
                </span>
              </span>
              {offen === e.id ? (
                <form className="flex items-center gap-1.5" onSubmit={(ev) => { ev.preventDefault(); speichere(e, ev.target.elements.zeit.value); }}>
                  <input type="time" name="zeit" defaultValue={uhr(e.ts)} autoFocus aria-label={`Uhrzeit für ${WAS[e.art]} von ${wer}`}
                         className="form-input !w-28 h-11 !py-0 !px-2 text-base num-tabular" />
                  <button type="submit" aria-label="Uhrzeit übernehmen" className="w-11 h-11 rounded-xl bg-system-green/15 text-system-green flex items-center justify-center">
                    <Icon name="check" size={17} strokeWidth={2.6} />
                  </button>
                </form>
              ) : (
                <>
                  <button type="button" onClick={() => setOffen(e.id)} aria-label={`${WAS[e.art]} von ${wer} um ${uhr(e.ts)}, Uhrzeit ändern`}
                          className="h-11 px-3 rounded-xl bg-bg-tertiary text-footnote font-semibold text-text-primary num-tabular">{uhr(e.ts)}</button>
                  <button type="button" onClick={() => loesche(e)} aria-label={`${WAS[e.art]} von ${wer} um ${uhr(e.ts)} löschen`}
                          className="w-11 h-11 rounded-xl text-system-red flex items-center justify-center">
                    <Icon name="trash" size={16} strokeWidth={2.2} />
                  </button>
                </>
              )}
            </div>
            </Wischzeile>
          );
        })}
      </div>
      <Wischhinweis>Nach links wischen löscht, nach rechts ändert die Uhrzeit.</Wischhinweis>
    </details>
  );
}
