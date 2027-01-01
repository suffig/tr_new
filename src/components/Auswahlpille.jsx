import Icon from './icons/Icon';

/**
 * Kleines Auswahlmenü: zeigt die Wahl, ein Tipp öffnet das Menü des Handys.
 *
 * Das <select> liegt durchsichtig über der Beschriftung. Selbst gezeigt wäre es
 * immer so breit wie sein längster Eintrag, und zwei davon passten nicht in
 * eine Zeile.
 *
 * @param optionen [{ id, label }]
 * @param name     Wonach gewählt wird, für Vorlesehilfen.
 * @param gesetzt  Hebt die Pille hervor: hier ist etwas anderes als sonst gewählt.
 */
export default function Auswahlpille({ optionen, wert, onWahl, name, icon, gesetzt = false, className = '' }) {
  const aktuell = optionen.find((o) => o.id === wert) || optionen[0];
  return (
    <span className={`relative inline-flex items-center gap-1.5 h-11 min-w-0 rounded-xl px-3 text-footnote font-semibold
                      focus-within:ring-2 focus-within:ring-system-blue ${
                        gesetzt ? 'bg-system-green/12 text-system-green' : 'bg-bg-tertiary text-text-primary'} ${className}`}>
      {icon && <Icon name={icon} size={15} strokeWidth={2.2} className={`flex-shrink-0 ${gesetzt ? '' : 'text-text-tertiary'}`} />}
      <span className="truncate flex-1" aria-hidden="true">{aktuell.label}</span>
      <Icon name="chevronDown" size={15} strokeWidth={2.4} className={`flex-shrink-0 ${gesetzt ? '' : 'text-text-tertiary'}`} />
      <select
        value={aktuell.id}
        onChange={(e) => onWahl(e.target.value)}
        aria-label={name}
        className="btn-compact absolute inset-0 w-full h-full opacity-0 cursor-pointer appearance-none text-base"
      >
        {optionen.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </span>
  );
}
