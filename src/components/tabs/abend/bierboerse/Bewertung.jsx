import { kategorie, noteAusKategorien } from '../../../../utils/bierboerse';
import { Kruege, NotenWahl } from './Bausteine';
import { note } from './formate';

/** Note setzen: elf Knöpfe, direkt antippbar. */
/**
 * Zwei Noten auf einer gemeinsamen Skala.
 *
 * Fuer Mengen — Glaeser, Ausgaben, Siege — ist die geteilte Flaeche die
 * richtige Darstellung: 12 zu 9 Glaeser sind wirklich 57 % zu 43 % des
 * Getrunkenen. Fuer Noten ist sie falsch. 7,5 zu 7,0 waeren 52 % zu 48 %, ein
 * fast mittiger Balken — er behauptete Gleichstand, wo auf einer Skala von
 * null bis zehn ein halber Punkt Unterschied liegt. Eine Note ist keine Menge,
 * die man zwischen zweien aufteilt.
 *
 * Also die Skala selbst: null links, zehn rechts, zwei Punkte darauf. Der
 * Abstand zwischen ihnen ist die Uneinigkeit, und die Lage sagt zusaetzlich,
 * ob es beiden gut oder beiden schlecht geschmeckt hat — das geht in jedem
 * Verhaeltnisbalken verloren.
 */
export function Notenvergleich({ label, aek, real, aekName, realName, klein = false }) {
  const a = Math.min(10, Math.max(0, Number(aek) || 0));
  const r = Math.min(10, Math.max(0, Number(real) || 0));
  const einig = Math.abs(a - r) < 0.05;
  const pos = (v) => `${(v / 10) * 100}%`;
  const von = Math.min(a, r), bis = Math.max(a, r);

  return (
    <div className={klein ? 'py-2' : 'py-2.5'}>
      <div className={`flex items-baseline gap-2 ${klein ? 'mb-1.5' : 'mb-2'}`}>
        <span className={`${klein ? 'text-footnote' : 'text-callout'} font-bold num-tabular ${
          a > r ? 'text-system-blue' : 'text-text-secondary'}`}>{note(a)}</span>
        <span className="flex-1 text-center text-caption2 text-text-tertiary truncate">{label}</span>
        <span className={`${klein ? 'text-footnote' : 'text-callout'} font-bold num-tabular ${
          r > a ? 'text-system-red' : 'text-text-secondary'}`}>{note(r)}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-bg-tertiary">
        {/* Die Strecke zwischen den beiden Noten — so weit lagt ihr auseinander. */}
        {!einig && (
          <div className="absolute inset-y-0 bg-text-tertiary/30 rounded-full"
               style={{ left: pos(von), width: pos(bis - von) }} />
        )}
        {einig ? (
          <span className="absolute w-2.5 h-2.5 rounded-full bg-system-green border-2 border-bg-secondary"
                style={{ left: pos(a), top: '50%', transform: 'translate(-50%, -50%)' }} />
        ) : (
          <>
            <span className="absolute w-2.5 h-2.5 rounded-full bg-system-blue border-2 border-bg-secondary"
                  style={{ left: pos(a), top: '50%', transform: 'translate(-50%, -50%)' }} />
            <span className="absolute w-2.5 h-2.5 rounded-full bg-system-red border-2 border-bg-secondary"
                  style={{ left: pos(r), top: '50%', transform: 'translate(-50%, -50%)' }} />
          </>
        )}
      </div>
      <div className="sr-only">
        {label}: {aekName} {note(a)} von 10, {realName} {note(r)} von 10.
        {einig ? ' Einig.' : ''}
      </div>
    </div>
  );
}

/**
 * Bewertung einer Person.
 *
 * Zwei Modi, weil die beiden Situationen verschieden sind: auf einer Börse
 * mit zwanzig Bieren will man zwei Taps und weiter, zu Hause bei drei
 * besonderen Flaschen darf es ausführlich sein.
 *
 *   einfach       eine Note von 0 bis 10, direkt eingetippt.
 *   ausführlich   je eingeschalteter Kategorie eine Note; die Gesamtnote
 *                 wird daraus gemittelt und ist KEIN Eingabefeld — zwei
 *                 Zahlen, die dasselbe meinen, laufen sonst auseinander.
 *
 * Die Gesamtnote ist in beiden Fällen dieselbe Zahl, mit der alle
 * Auswertungen rechnen. Ein Wechsel des Modus macht alte Einträge deshalb
 * nicht wertlos.
 */
export function BewertungsBlock({ modus, kategorien, noten, onNoten, gesamt, auswahl, onGesamt, farbe }) {
  const gerechnet = noteAusKategorien(noten);
  const anzeige = modus === 'ausfuehrlich' ? (gerechnet ?? gesamt ?? null) : (gesamt ?? null);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Kruege note={anzeige} groesse={16} />
        <span className="text-caption2 text-text-tertiary">
          {anzeige == null ? 'noch nicht bewertet' : `${note(anzeige)} von 10`}
          {modus === 'ausfuehrlich' && gerechnet == null && gesamt != null ? ' (bisher)' : ''}
        </span>
      </div>

      {modus === 'einfach' ? (
        <NotenWahl wert={auswahl ?? gesamt} onChange={onGesamt} farbe={farbe} />
      ) : kategorien.length === 0 ? (
        <p className="text-caption2 text-text-tertiary">
          Keine Kategorie eingeschaltet — unter „Einstellungen“ auswählen.
        </p>
      ) : (
        kategorien.map((id) => {
          const k = kategorie(id);
          if (!k) return null;
          return (
            <div key={id}>
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-caption2 text-text-secondary">{k.label}</span>
                <span className="text-caption2 text-text-tertiary truncate hidden min-[340px]:inline">{k.hilfe}</span>
                <span className="ml-auto text-caption2 num-tabular text-text-tertiary flex-shrink-0">
                  {noten[id] == null ? '—' : noten[id]}
                </span>
              </div>
              <NotenWahl wert={noten[id] ?? null} beschriftung={k.label} farbe={farbe}
                         onChange={(n) => {
                           const neu = { ...noten };
                           if (n == null) delete neu[id]; else neu[id] = n;
                           onNoten(neu);
                         }} />
            </div>
          );
        })
      )}
    </div>
  );
}
