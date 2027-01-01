import { useRef } from 'react';

/**
 * Blendet eine Unteransicht beim Wechsel ein. Beim ersten Öffnen nicht: dann
 * bewegt sich schon der ganze Bereich.
 */
export default function Ansichtswechsel({ wert, className = '', children }) {
  const erster = useRef(wert);
  const gewechselt = useRef(false);
  if (wert !== erster.current) gewechselt.current = true;
  return <div key={String(wert)} className={`${gewechselt.current ? 'ansicht-wechsel' : ''} ${className}`}>{children}</div>;
}
