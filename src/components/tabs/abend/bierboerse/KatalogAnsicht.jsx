import { useMemo, useState } from 'react';
import { bierFundstuecke, katalogBestenListe, sortenVerteilung } from '../../../../utils/bierboerse';
import Icon from '../../../icons/Icon';
import { Kruege } from './Bausteine';
import { euro, note, prozent } from './formate';

/** Katalogansicht: alle Biere über alle Börsen hinweg. */
export function KatalogAnsicht({ katalog, verkostungen, boersen, onBier }) {
  const [suche, setSuche] = useState('');
  const [art, setArt] = useState('alle');
  const [brauerei, setBrauerei] = useState('alle');
  const [land, setLand] = useState('alle');
  // 'note' ist die bisherige Reihenfolge (Bestenliste). 'brauerei' gruppiert
  // stattdessen — sinnvoll, wenn man wissen will, was man von wem schon hatte.
  const [sortierung, setSortierung] = useState('note');

  const funde = useMemo(() => bierFundstuecke(verkostungen, katalog), [verkostungen, katalog]);
  const sorten = useMemo(() => sortenVerteilung(verkostungen, katalog), [verkostungen, katalog]);

  const liste = useMemo(() => {
    const alle = katalogBestenListe(verkostungen, katalog);
    const s = suche.trim().toLowerCase();
    // Den Rang aus der Bestenliste festhalten, BEVOR umsortiert wird.
    //
    // Die Zahl links war der Listenplatz (i + 1). Nach Note stimmt das
    // zufaellig mit dem Rang ueberein — nach Brauerei sortiert waere sie eine
    // fortlaufende Nummer ohne Bedeutung, und der gelb hervorgehobene "Erste"
    // waere nur die alphabetisch erste Brauerei.
    const mitRang = alle.map((e, i) => ({ ...e, rang: i + 1 }));
    const gefiltert = mitRang.filter((e) =>
      (art === 'alle' || e.bier.art === art) &&
      (brauerei === 'alle' || (e.bier.brauerei || '') === brauerei) &&
      (land === 'alle' || (e.bier.land || '') === land) &&
      (!s || e.bier.name.toLowerCase().includes(s) ||
        String(e.bier.brauerei || '').toLowerCase().includes(s)));

    // Nach Brauerei sortieren heisst: Brauerei zuerst, innerhalb davon der
    // Name. Sonst stuenden die Biere einer Brauerei zwar beieinander, aber in
    // zufaelliger Reihenfolge. Biere OHNE Brauerei ans Ende, nicht an den
    // Anfang — sonst begruesst die Liste einen mit dem Unbekannten.
    if (sortierung === 'brauerei') {
      return [...gefiltert].sort((x, y) => {
        const bx = x.bier.brauerei || '';
        const by = y.bier.brauerei || '';
        if (!bx !== !by) return bx ? -1 : 1;
        return String(bx).localeCompare(String(by), 'de')
          || String(x.bier.name).localeCompare(String(y.bier.name), 'de');
      });
    }
    return gefiltert;
  }, [katalog, verkostungen, suche, art, brauerei, land, sortierung]);

  const brauereien = useMemo(
    () => [...new Set(katalog.map((b) => b.brauerei).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), 'de')),
    [katalog]);

  const arten = useMemo(
    () => [...new Set(katalog.map((b) => b.art).filter(Boolean))].sort(),
    [katalog]
  );

  const laender = useMemo(
    () => [...new Set(katalog.map((b) => b.land).filter(Boolean))].sort(),
    [katalog]
  );

  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="search" size={16} strokeWidth={2.2}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" />
        <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)}
               placeholder="Bier oder Brauerei suchen…" className="form-input w-full pl-9" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {arten.length > 0 && (
          <select value={art} onChange={(e) => setArt(e.target.value)} className="form-input w-full text-sm">
            <option value="alle">Alle Sorten</option>
            {arten.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
        {brauereien.length > 0 && (
          <select value={brauerei} onChange={(e) => setBrauerei(e.target.value)} className="form-input w-full text-sm">
            <option value="alle">Alle Brauereien</option>
            {brauereien.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        )}
        {/* Nur zeigen, wenn wirklich mehrere Laender vorkommen. Bei einer
            reinen Deutschland-Sammlung waere das ein Filter, der nichts
            filtert. */}
        {laender.length > 1 && (
          <select value={land} onChange={(e) => setLand(e.target.value)}
                  className="form-input w-full text-sm col-span-2">
            <option value="alle">Alle Länder</option>
            {laender.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        )}
      </div>

      <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl">
        {[['note', 'Nach Note'], ['brauerei', 'Nach Brauerei']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setSortierung(id)}
                  aria-pressed={sortierung === id}
                  className={`flex-1 py-1.5 rounded-lg text-footnote font-semibold transition-colors ${
                    sortierung === id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-baseline justify-between px-1">
        <span className="text-caption1 text-text-secondary">{liste.length} Biere</span>
        <span className="text-caption1 text-text-tertiary">{boersen.length} Börsen</span>
      </div>

      {liste.length === 0 ? (
        <div className="modern-card p-8 text-center text-text-muted">Noch nichts im Katalog.</div>
      ) : (
        <div className="modern-card divide-y divide-border-light">
          {liste.map((e) => (
            /* Gestapelt statt alles in einer Zeile: Krüge, Note und Rang
               fressen auf 375px so viel Breite, dass für den Text keine 100px
               blieben — da wurde schon der Biername abgeschnitten. Jetzt
               stehen Name und Note oben, die Angaben darunter über die volle
               Breite. */
            <button key={e.bier_id} type="button" onClick={() => onBier(e.bier)}
                    className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left">
              <span className={`w-5 text-center text-sm font-bold flex-shrink-0 mt-0.5 ${
                e.rang === 1 ? 'text-system-yellow' : 'text-text-tertiary'}`}>{e.rang}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-text-primary truncate">{e.bier.name}</span>
                  <span className="ml-auto num-tabular text-sm font-bold text-text-primary flex-shrink-0">
                    {note(e.note)}
                  </span>
                </div>
                <div className="text-caption2 text-text-tertiary">
                  {[e.bier.brauerei, e.bier.art, e.bier.alkohol ? prozent(e.bier.alkohol) : null,
                    `${e.glaeser}× getrunken`,
                    e.preisSchnitt != null ? `Ø ${euro(e.preisSchnitt)}` : null].filter(Boolean).join(' · ')}
                </div>
                <div className="mt-1"><Kruege note={e.note} /></div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Auswertungen — sie beziehen sich auf ALLE Biere, deshalb erst unter der
          Liste und nur, solange nicht gefiltert wird. Sonst stünden hier Zahlen,
          die zu dem darüber nicht passen. */}
      {suche.trim() === '' && art === 'alle' && (
        <>
          {sorten.length > 1 && (
            <div className="modern-card p-4">
              <div className="text-footnote font-semibold text-text-muted mb-2.5">Nach Sorte</div>
              <div className="space-y-2">
                {sorten.map((s) => {
                  const anteil = sorten[0].glaeser ? (s.glaeser / sorten[0].glaeser) * 100 : 0;
                  return (
                    <div key={s.art}>
                      <div className="flex items-baseline gap-2 text-caption1 mb-0.5">
                        <span className="text-text-primary truncate">{s.art}</span>
                        <span className="ml-auto num-tabular text-text-secondary flex-shrink-0">
                          {s.glaeser} {s.glaeser === 1 ? 'Glas' : 'Gläser'}
                        </span>
                        <span className="num-tabular text-text-tertiary w-8 text-right flex-shrink-0">
                          {note(s.schnitt)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                        <div className="h-full rounded-full bg-system-yellow" style={{ width: `${anteil}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-caption2 text-text-tertiary mt-2">
                Balken zeigen die Gläser, die Zahl rechts die Durchschnittsnote der Sorte.
              </p>
            </div>
          )}

          {funde.length > 0 && (
            <div className="modern-card p-4">
              <div className="text-footnote font-semibold text-text-muted mb-2.5">Fundstücke</div>
              <div className="space-y-2.5">
                {funde.map((f) => (
                  <div key={f.id} className="flex items-start gap-2.5">
                    <Icon name={f.icon} size={16} strokeWidth={2.2}
                          className={`${f.farbe} flex-shrink-0 mt-0.5`} />
                    <div className="min-w-0">
                      <div className="text-caption1 font-semibold text-text-primary">{f.titel}</div>
                      <div className="text-caption1 text-text-secondary">{f.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
