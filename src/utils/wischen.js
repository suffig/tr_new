// Rechnung hinter components/Wischzeile.jsx.

/** Ab hier loest Loslassen aus. */
export const schwelle = (breite) => Math.min(110, breite * 0.3);

/** 'x' waagerecht, 'y' senkrecht, null noch offen. Im Zweifel scrollen. */
export function richtung(dx, dy) {
  if (Math.hypot(dx, dy) < 10) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
}

/** Weg der Zeile: nur dorthin, wo etwas liegt, und hinter der Schwelle zaeher. */
export function weg(dx, breite, { links, rechts }) {
  if ((dx < 0 && !links) || (dx > 0 && !rechts)) return 0;
  const s = schwelle(breite);
  const d = Math.abs(dx);
  return Math.sign(dx) * (d <= s ? d : s + (d - s) * 0.35);
}
