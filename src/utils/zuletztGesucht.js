/** Die letzten geoeffneten Suchtreffer, je Geraet. */
const SPEICHER = 'fusta_suche_zuletzt_v1';
const HOECHSTENS = 5;

export function ladeZuletzt() {
  try {
    const l = JSON.parse(localStorage.getItem(SPEICHER) || '[]');
    return Array.isArray(l) ? l.filter((r) => r?.type && r.title && r.tab).slice(0, HOECHSTENS) : [];
  } catch { return []; }
}

export function merkeZuletzt(treffer) {
  const liste = [treffer, ...ladeZuletzt().filter((r) => r.type !== treffer.type || r.id !== treffer.id)].slice(0, HOECHSTENS);
  try { localStorage.setItem(SPEICHER, JSON.stringify(liste)); } catch { /* dann eben nicht */ }
  return liste;
}

export function leereZuletzt() {
  try { localStorage.removeItem(SPEICHER); } catch { /* ignore */ }
}
