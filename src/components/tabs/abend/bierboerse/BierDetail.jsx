import { useMemo } from 'react';
import { KATEGORIE_KATALOG, PERSONEN, ZAHLER, bierVerlauf, bierZwilling, notenVon } from '../../../../utils/bierboerse';
import TeamLogo from '../../../TeamLogo';
import { Kruege, Modal } from './Bausteine';
import { datum, euro, note, prozent } from './formate';

/**
 * Ein Bier über alle Börsen hinweg.
 *
 * Erst hier zahlt sich der Katalog aus: dasselbe Bier auf drei Abenden ist
 * drei Zeilen in der Datenbank, aber ein Bier — und die Frage, ob es beim
 * zweiten Mal besser ankam oder nur billiger war, lässt sich vorher nirgends
 * beantworten.
 */
export function BierDetail({ bier, verkostungen, boersen, katalog, onSchliessen }) {
  const v = useMemo(() => bierVerlauf(bier.id, verkostungen, boersen), [bier.id, verkostungen, boersen]);
  const literSchnitt = v.literpreise.length
    ? v.literpreise.reduce((s, p) => s + p, 0) / v.literpreise.length : null;

  // Je Kategorie der Schnitt beider ueber alle Verkostungen dieses Biers.
  // Die Gesamtnote sagt "7,3" — hier sieht man, ob das ein rundes Bier war
  // oder eines, das nur wegen des Preises so weit oben steht.
  const proKategorie = useMemo(() => {
    const eigene = (verkostungen || []).filter((x) => x.bier_id === bier.id);
    return KATEGORIE_KATALOG.map((k) => {
      const werte = [];
      for (const x of eigene) {
        for (const key of ['aek', 'real']) {
          const n = notenVon(x, key)[k.id];
          if (n != null) werte.push(Number(n));
        }
      }
      return { ...k, schnitt: werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null };
    }).filter((k) => k.schnitt != null);
  }, [bier.id, verkostungen]);

  const zwilling = useMemo(
    () => bierZwilling(bier.id, verkostungen, katalog),
    [bier.id, verkostungen, katalog]);

  return (
    <Modal titel={bier.name} onSchliessen={onSchliessen}>
      <div className="space-y-3">
        <div className="text-center">
          <div className="text-caption1 text-text-secondary">
            {[bier.brauerei, bier.art, bier.alkohol ? prozent(bier.alkohol) : null,
              bier.land].filter(Boolean).join(' · ') || 'Keine weiteren Angaben'}
          </div>
          <div className="stat-display text-[2.125rem] num-tabular text-text-primary mt-2 leading-none">
            {note(v.schnitt)}
          </div>
          <div className="mt-1.5"><Kruege note={v.schnitt} groesse={20} /></div>
          <div className="text-caption2 text-text-tertiary mt-1">
            {v.schnitt == null ? 'noch nicht bewertet' : 'von 10'}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            ['Börsen', v.boersen],
            ['Gläser', v.glaeser],
            ['Ø Preis', v.preisSchnitt == null ? '—' : euro(v.preisSchnitt)],
          ].map(([label, wert]) => (
            <div key={label} className="panel-gray rounded-xl p-2.5 text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary truncate">{wert}</div>
              <div className="text-caption2 text-text-tertiary">{label}</div>
            </div>
          ))}
        </div>

        {/* Wie die beiden es sehen */}
        <div className="grid grid-cols-2 gap-2">
          {PERSONEN.map((p) => {
            const s = v.jePerson[p.team];
            return (
              <div key={p.key} className="panel-gray rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <TeamLogo team={p.key} size="xs" />
                  <span className={`text-footnote font-semibold truncate ${p.farbe}`}>{p.name}</span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="stat-display text-[1.0625rem] num-tabular text-text-primary">
                    {note(s.schnitt)}
                  </span>
                  <span className="text-caption2 text-text-tertiary">
                    {s.glaeser} {s.glaeser === 1 ? 'Glas' : 'Gläser'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {proKategorie.length > 0 && (
          <div className="panel-gray rounded-xl p-3">
            <div className="text-caption2 text-text-tertiary mb-2">Aufgeschlüsselt</div>
            <div className="space-y-2">
              {proKategorie.map((k) => (
                <div key={k.id}>
                  <div className="flex items-baseline gap-2 text-caption2 mb-0.5">
                    <span className="text-text-secondary">{k.label}</span>
                    <span className="ml-auto num-tabular text-text-primary font-semibold">{note(k.schnitt)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                    <div className="h-full rounded-full bg-system-yellow"
                         style={{ width: `${(k.schnitt / 10) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Das Bier mit dem ähnlichsten Kategorie-Profil. Erst mit den
            Kategorien wird so ein Vergleich moeglich — zwei Gesamtnoten von
            7,0 sagen nichts darueber, ob es dieselbe Art von 7,0 war. */}
        {zwilling && (
          <div className="panel-gray rounded-xl p-3">
            <div className="text-caption2 text-text-tertiary mb-1">Ähnlich fandet ihr</div>
            <div className="font-semibold text-text-primary truncate">{zwilling.bier.name}</div>
            <div className="text-caption2 text-text-secondary">
              {zwilling.abstand < 0.5 ? 'Fast dasselbe Profil' : `Im Schnitt ${note(zwilling.abstand)} Punkte Abstand`}
              {` über ${zwilling.gemeinsam} ${zwilling.gemeinsam === 1 ? 'Kategorie' : 'Kategorien'}`}
              {/* "am deutlichsten", nicht "nur": es ist der groesste der
                  Unterschiede, nicht der einzige. */}
              {zwilling.groessterUnterschied && Math.abs(zwilling.groessterUnterschied.differenz) >= 1 && (
                <>
                  {`, am deutlichsten bei ${zwilling.groessterUnterschied.label} `}
                  {`(${note(Math.abs(zwilling.groessterUnterschied.differenz))} `}
                  {zwilling.groessterUnterschied.differenz > 0 ? 'besser)' : 'schlechter)'}
                </>
              )}
              .
            </div>
          </div>
        )}

        {v.einig != null && (
          <p className="text-caption1 text-text-secondary">
            {v.einig < 0.5
              ? 'Da sind sich beide einig.'
              : v.einig >= 3
                ? `Streitfall — ${note(v.einig)} Punkte auseinander.`
                : `${note(v.einig)} Punkte auseinander.`}
          </p>
        )}

        {/* Preise. Der Literpreis steht dabei, weil ein Glaspreis ohne die
            Größe nichts über teuer oder billig aussagt. */}
        {v.preisSchnitt != null && (
          <div className="panel-gray rounded-xl p-3 space-y-1 text-caption1">
            <div className="flex justify-between">
              <span className="text-text-secondary">Günstigstes Glas</span>
              <span className="num-tabular text-text-primary">{euro(v.preisMin)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Teuerstes Glas</span>
              <span className="num-tabular text-text-primary">{euro(v.preisMax)}</span>
            </div>
            {literSchnitt != null && (
              <div className="flex justify-between">
                <span className="text-text-secondary">Ø je Liter</span>
                <span className="num-tabular text-text-primary">{euro(literSchnitt)}</span>
              </div>
            )}
          </div>
        )}

        {/* Wo es getrunken wurde */}
        <div>
          <div className="text-footnote font-semibold text-text-muted mb-2">
            Getrunken auf {v.boersen} {v.boersen === 1 ? 'Börse' : 'Börsen'}
          </div>
          <div className="divide-y divide-border-light">
            {v.verkostungen.map((e) => {
              const zahler = ZAHLER.find((z) => z.id === e.bezahlt_von);
              return (
                <div key={e.id} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-text-primary truncate">{e.boerse?.name || 'Unbekannte Börse'}</div>
                    {/* Kein truncate: sonst faellt genau der Zahler hinten
                        weg, der hier die interessanteste Angabe ist. */}
                    <div className="text-caption2 text-text-tertiary">
                      {[datum(e.boerse?.datum),
                        e.preis != null ? euro(e.preis) : null,
                        e.groesse_ml ? `${e.groesse_ml} ml` : null,
                        `${(e.anzahl_aek || 0) + (e.anzahl_real || 0)}×`,
                        zahler ? (zahler.id === 'geteilt' ? 'geteilt' : `zahlt ${zahler.label}`) : null,
                      ].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <Kruege note={e.note} />
                  <span className="num-tabular text-sm font-bold text-text-primary w-8 text-right flex-shrink-0">
                    {note(e.note)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
