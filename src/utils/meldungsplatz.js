// Welche Meldungen einer neueren Platz machen.

const sorte = (t) => {
  if (t.type === 'error') return 'fehler';
  return t.id === 'eingetragen' || t.id === 'geloescht' ? 'zurueck' : 'info';
};

/**
 * Je Sorte bleibt nur die neueste stehen. Eine Info weicht ausserdem allem
 * Neueren. „Rueckgaengig" und Fehler weichen keiner Info: die braucht man noch.
 * Lange Fehler (ab 10 s) bleiben auch neben einem neueren Fehler.
 *
 * @param toasts wie von useToasterStore
 * @returns ids, die zugehen sollen
 */
export function ueberholte(toasts) {
  const offen = toasts.filter((t) => t.visible && t.type !== 'loading')
    .sort((a, b) => b.createdAt - a.createdAt);
  return offen.filter((t, i) => {
    const s = sorte(t);
    if (i === 0) return false;
    if (s === 'info') return true;
    if (s === 'fehler' && t.duration >= 10_000) return false;
    return offen.slice(0, i).some((n) => sorte(n) === s);
  }).map((t) => t.id);
}
