/** Angefangene Spiele. Liegen nur auf diesem Geraet, bis sie gespeichert sind. */
const KEY = 'fusta_match_drafts_v1';

export function ladeEntwuerfe() {
  try {
    const liste = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch { return []; }
}

export function aendereEntwuerfe(aendern) {
  const neu = aendern(ladeEntwuerfe());
  try { localStorage.setItem(KEY, JSON.stringify(neu)); } catch { /* Speicher voll */ }
  return neu;
}
