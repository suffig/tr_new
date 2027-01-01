import Icon from '../../icons/Icon';

/**
 * Einheitlicher Rahmen fuer den ganzen Duell-Bereich.
 *
 * Vorher hatte fast jeder Abschnitt seinen eigenen Kopf: mal Icon links, mal
 * ohne, mal mit Zusatz rechts, mal in anderer Groesse. Ein Rahmen fuer alle
 * macht den Tab ruhig — und neue Auswertungen fuegen sich von selbst ein.
 */
export function Karte({ icon, iconClass = 'text-text-tertiary', titel, zusatz, hinweis, children, className = '' }) {
  return (
    <div className={`modern-card p-4 ${className}`}>
      {/* Umbrechend statt abschneidend: in den schmalen Karten des
          Zweier-Rasters passte "Aktuelle Serie" neben dem Zusatz nicht mehr
          und wurde zu "Aktuelle S…". Der Titel hat Vorrang, der Zusatz
          rutscht notfalls in die zweite Zeile. */}
      {(titel || zusatz) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2.5">
          {icon && <Icon name={icon} size={15} strokeWidth={2.2} className={`${iconClass} flex-shrink-0`} />}
          <span className="text-footnote font-semibold text-text-muted">{titel}</span>
          {zusatz != null && (
            <span className="ml-auto text-caption2 text-text-tertiary num-tabular">{zusatz}</span>
          )}
        </div>
      )}
      {children}
      {hinweis && <p className="text-caption2 text-text-tertiary mt-2">{hinweis}</p>}
    </div>
  );
}

/** Kompakte Kennzahl im Raster — gleiche Optik wie Karte, nur kleiner. */
export function StatCard({ iconName, iconClass, label, zusatz, children }) {
  return (
    <Karte icon={iconName} iconClass={iconClass} titel={label} zusatz={zusatz}>
      <div className="text-text-primary">{children}</div>
    </Karte>
  );
}

/** Zwei Personen, ein Balken — das wiederkehrende Muster im Duell. */
export function Gegenueber({ aek, real, aekName, realName, einheit = '', klein = false }) {
  const summe = (Number(aek) || 0) + (Number(real) || 0);
  const anteil = summe > 0 ? (aek / summe) * 100 : 50;
  return (
    <div>
      <div className={`flex items-baseline justify-between ${klein ? 'text-caption1' : 'text-sm'}`}>
        <span className="text-system-blue font-semibold truncate">
          {klein ? '' : `${aekName} · `}<span className="num-tabular">{aek}{einheit}</span>
        </span>
        <span className="text-system-red font-semibold truncate">
          <span className="num-tabular">{real}{einheit}</span>{klein ? '' : ` · ${realName}`}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full overflow-hidden bg-bg-tertiary flex">
        <div className="bg-system-blue h-full" style={{ width: `${anteil}%` }} />
        <div className="bg-system-red h-full" style={{ width: `${100 - anteil}%` }} />
      </div>
    </div>
  );
}
