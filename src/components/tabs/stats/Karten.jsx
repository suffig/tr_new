/**
 * Karte fuer eine herausragende Einzelleistung.
 *
 * Ersetzt drei "mobile-overview-card": die trugen VERSALIEN-Ueberschriften,
 * hover:scale-105 und einen Buchstabenkreis ("A", "R") als Team-Kennung —
 * drei Dinge, die es sonst nirgends in der App gibt, waehrend ueberall sonst
 * das Wappen steht.
 */
export function HighlightKarte({ logo, titel, akzent, wert, was, zeilen = [] }) {
  return (
    <div className="modern-card p-4">
      <div className="flex items-center gap-2 mb-2">
        {logo}
        <span className={`text-caption1 font-semibold truncate ${akzent}`}>{titel}</span>
      </div>
      <div className="stat-display text-[1.625rem] num-tabular text-text-primary leading-none">{wert}</div>
      <div className="text-caption1 text-text-secondary mt-1">{was}</div>
      {zeilen.filter(Boolean).map((t, i) => (
        <div key={i} className="text-caption2 text-text-tertiary mt-0.5 truncate">{t}</div>
      ))}
    </div>
  );
}

/**
 * Kennzahl-Kachel im Stil der uebrigen App.
 *
 * Vorher standen hier vier "mobile-metric-card" mit Farbverlauf-Icons — ein
 * Muster, das es NUR in dieser Datei gab, waehrend der Rest der App
 * durchgehend modern-card + stat-display benutzt. Zwei Designsprachen in
 * einer App faellt beim Blaettern sofort auf.
 */
export function Kennzahl({ wert, label, zusatz, gross = false }) {
  return (
    <div className="panel-gray rounded-xl p-3 text-center">
      <div className={`stat-display num-tabular text-text-primary truncate ${gross ? 'text-[1.375rem]' : 'text-[1.0625rem]'}`}>
        {wert}
      </div>
      <div className="text-caption2 text-text-tertiary mt-0.5">{label}</div>
      {zusatz && <div className="text-caption2 text-text-tertiary mt-0.5 num-tabular">{zusatz}</div>}
    </div>
  );
}
