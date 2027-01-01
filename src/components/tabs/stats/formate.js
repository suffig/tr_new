/** Immer zweistellig: „01.08.2026" unter „12.08.2026". */
export const datumLang = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Dezimalzahl deutsch: 2,33 statt 2.33. */
export const dez = (n, stellen = 2) =>
  Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
