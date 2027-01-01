import { useMemo, useState } from 'react';
import { bestandNachFeld, eigeneWerte, preisEntwicklungJeBier, trinkprofil } from '../../../../utils/bierboerse';
import TeamLogo from '../../../TeamLogo';
import { euro, note } from './formate';

/**
 * Bestand — jede Sorte, jedes Land, jede Brauerei, die es gibt.
 *
 * DIE ANDEREN KARTEN BEANTWORTEN EINE ANDERE FRAGE
 * "Sortenvorliebe" und "Herkunft" laufen über die Verkostungen und zeigen,
 * was ihr getrunken habt. Wer in der Verwaltung eine Sorte anlegt, sucht sie
 * dort vergeblich — und das sieht aus, als sei das Anlegen nicht angekommen.
 * Diese Karte zeigt den BESTAND: alles Bekannte, auch das noch nicht
 * Getrunkene, klar als solches ausgewiesen.
 *
 * Kein erfundener Nullwert: was nie im Glas war, bekommt keine Note und
 * keinen Balken, sondern steht als "noch nicht getrunken" da.
 */
export function Bestandskarte({ katalog, verkostungen }) {
  const [feld, setFeld] = useState('art');
  const reiter = [
    { id: 'art', label: 'Sorten', einzahl: 'Sorte' },
    { id: 'land', label: 'Länder', einzahl: 'Land' },
    { id: 'brauerei', label: 'Brauereien', einzahl: 'Brauerei' },
  ];
  const aktuell = reiter.find((r) => r.id === feld);

  const liste = useMemo(
    () => bestandNachFeld(feld, katalog, verkostungen, eigeneWerte(feld)),
    [feld, katalog, verkostungen]
  );
  const hoechster = liste[0]?.glaeser || 1;
  const offen = liste.filter((e) => !e.getrunken);

  if (!liste.length) return null;

  return (
    <div className="modern-card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2.5">
        <span className="text-footnote font-semibold text-text-muted">Bestand</span>
        <span className="text-caption2 text-text-tertiary">
          {liste.length} {liste.length === 1 ? aktuell.einzahl : aktuell.label}
        </span>
      </div>

      <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl mb-2.5">
        {reiter.map((r) => (
          <button key={r.id} type="button" onClick={() => setFeld(r.id)}
                  aria-pressed={feld === r.id}
                  className={`flex-1 py-1.5 rounded-lg text-caption2 font-semibold transition-colors ${
                    feld === r.id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5 max-h-72 overflow-y-auto">
        {liste.map((e) => (
          <div key={e.wert}>
            <div className="flex items-baseline gap-2 text-caption1">
              <span className={`truncate flex-1 min-w-0 ${
                e.getrunken ? 'text-text-primary' : 'text-text-tertiary'}`}>
                {e.wert}
              </span>
              <span className="num-tabular text-text-secondary flex-shrink-0 text-caption2">
                {e.getrunken
                  ? `${e.glaeser} ${e.glaeser === 1 ? 'Glas' : 'Gläser'}`
                    + ` · ${e.biere} ${e.biere === 1 ? 'Bier' : 'Biere'}`
                    + (e.schnitt != null ? ` · ${note(e.schnitt)}` : '')
                  : e.biere > 0
                    ? `${e.biere} ${e.biere === 1 ? 'Bier' : 'Biere'} · noch nicht getrunken`
                    : 'noch kein Bier'}
              </span>
            </div>
            {/* Balken nur, wo etwas getrunken wurde. Ein Nullbalken sähe aus
                wie ein sehr kleiner Wert, nicht wie "gar keiner". */}
            {e.getrunken && (
              <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden mt-1">
                <div className="h-full bg-system-teal/70"
                     style={{ width: `${Math.max(3, (e.glaeser / hoechster) * 100)}%` }} />
              </div>
            )}
          </div>
        ))}
      </div>

      {offen.length > 0 && (
        <p className="text-caption2 text-text-tertiary mt-2">
          {offen.length} {offen.length === 1 ? `${aktuell.einzahl} wartet` : `${aktuell.label} warten`} noch
          — angelegt, aber noch nicht im Glas gewesen.
        </p>
      )}
    </div>
  );
}

/**
 * Trinkprofil — die Gesamtsicht auf beide, über alle Abende.
 *
 * Je Abend gibt es diese Zahlen schon; was fehlte, war der Vergleich über
 * alles. "Wer trinkt mehr" beantwortet ein einzelner Abend nicht.
 */
export function Trinkprofil({ verkostungen, katalog }) {
  const profile = useMemo(() => trinkprofil(verkostungen, katalog), [verkostungen, katalog]);
  if (!profile.some((p) => p.glaeser > 0 || p.bewertet > 0)) return null;

  // Fuer die Balken: der jeweils groessere Wert ist der Massstab, damit man
  // die beiden nebeneinander vergleichen kann statt gegen eine feste Skala.
  const max = (feld) => Math.max(...profile.map((p) => Number(p[feld]) || 0), 1);
  // kommaEins lebt in BilanzAnsicht; hier die gleiche Formatierung lokal,
  // statt sie nach oben zu ziehen und zwei Stellen aneinanderzubinden.
  const einsNach = (n, stellen = 1) =>
    n == null ? '—' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: stellen });

  const zeilen = [
    { feld: 'glaeser', label: 'Gläser', zeige: (p) => p.glaeser },
    { feld: 'liter', label: 'Liter', zeige: (p) => einsNach(p.liter, 1) },
    { feld: 'ausgaben', label: 'Wert des Getrunkenen', zeige: (p) => euro(p.ausgaben) },
    { feld: 'staerke', label: 'Ø Stärke', zeige: (p) => (p.staerke == null ? '—' : `${einsNach(p.staerke, 1)} %`) },
    { feld: 'schnitt', label: 'Ø Note', zeige: (p) => note(p.schnitt) },
  ];

  return (
    <div className="modern-card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2.5">
        <span className="text-footnote font-semibold text-text-muted">Trinkprofil</span>
        <span className="text-caption2 text-text-tertiary">über alle Abende</span>
      </div>

      <div className="space-y-2.5">
        {zeilen.map((z) => (
          <div key={z.feld}>
            <div className="text-caption2 text-text-tertiary mb-1">{z.label}</div>
            {profile.map((p) => (
              <div key={p.key} className="flex items-center gap-2 mb-1">
                <TeamLogo team={p.key} size="xs" />
                <div className="flex-1 min-w-0 h-2 rounded-full bg-bg-tertiary overflow-hidden">
                  <div className={`h-full ${p.key === 'aek' ? 'bg-system-blue/70' : 'bg-system-red/70'}`}
                       style={{ width: `${Math.max(3, ((Number(p[z.feld]) || 0) / max(z.feld)) * 100)}%` }} />
                </div>
                <span className="num-tabular text-caption2 text-text-secondary w-20 text-right flex-shrink-0">
                  {z.zeige(p)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Die Lieblingssorte steht dazu, weil sie die Zahlen erklaert: wer
          Doppelbock mag, liegt bei der Staerke vorn, ohne mehr zu trinken. */}
      <div className="mt-2.5 pt-2.5 border-t border-border-light space-y-1">
        {profile.map((p) => (
          <div key={p.key} className="text-caption2 text-text-tertiary">
            <span className={`font-semibold ${p.farbe}`}>{p.name}</span>
            {p.lieblingssorte
              ? ` trinkt am liebsten ${p.lieblingssorte.art} (${p.lieblingssorte.glaeser} ${
                  p.lieblingssorte.glaeser === 1 ? 'Glas' : 'Gläser'})`
              : ' — noch keine Sorte oft genug getrunken'}
            {p.bewertet > 0 && ` · ${p.bewertet} ${p.bewertet === 1 ? 'Bewertung' : 'Bewertungen'}`}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Preisentwicklung je Bier.
 *
 * Nur Biere mit mindestens zwei Preisen — ein einzelner Preis ist keine
 * Entwicklung. Verkostungen ohne Preis fallen raus statt als 0 € zu zaehlen:
 * ein nicht eingetragener Preis ist kein geschenktes Bier.
 */
export function Preisentwicklung({ verkostungen, boersen, katalog }) {
  const liste = useMemo(
    () => preisEntwicklungJeBier(verkostungen, boersen, katalog),
    [verkostungen, boersen, katalog]);
  if (!liste.length) return null;

  return (
    <div className="modern-card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2.5">
        <span className="text-footnote font-semibold text-text-muted">Preisentwicklung</span>
        <span className="text-caption2 text-text-tertiary">
          {liste.length} {liste.length === 1 ? 'Bier' : 'Biere'} mehrfach gekauft
        </span>
      </div>
      <div className="space-y-2.5">
        {liste.slice(0, 8).map((e) => {
          const teurer = e.differenz > 0.001;
          const guenstiger = e.differenz < -0.001;
          return (
            <div key={e.bier.id}>
              <div className="flex items-baseline gap-2 text-caption1">
                <span className="text-text-primary truncate flex-1 min-w-0">{e.bier.name}</span>
                <span className="num-tabular text-text-secondary flex-shrink-0 text-caption2">
                  {euro(e.erster)} → {euro(e.letzter)}
                </span>
              </div>
              <div className="flex items-baseline gap-2 text-caption2 mt-0.5">
                <span className={teurer ? 'text-system-red' : guenstiger ? 'text-system-green' : 'text-text-tertiary'}>
                  {teurer ? '+' : ''}{euro(e.differenz)}
                  {!teurer && !guenstiger && ' gleich geblieben'}
                </span>
                <span className="text-text-tertiary ml-auto">
                  {e.punkte.length}× gekauft
                  {e.teuerster !== e.guenstigster
                    && ` · ${euro(e.guenstigster)}–${euro(e.teuerster)}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
