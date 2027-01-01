export const euro = (n) => `${(Number(n) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

// Alkoholangaben kommen als Zahl aus der Datenbank und wuerden sonst als
// "5.2 %" mitten im deutschen Text stehen.
export const prozent = (n) => `${Number(n).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;

export const datum = (s) => s ? new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

// Noten immer mit einer Nachkommastelle. "7" neben "7,5" sieht aus, als waere
// die eine Zahl genauer gemessen als die andere — dabei sind beide dasselbe
// Mittel aus denselben Kategorien.
export const note = (n) => n == null
  ? '—'
  : Number(n).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
