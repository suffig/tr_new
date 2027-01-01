// Groessere Schrift und Knoepfe. Je Geraet, nicht je Konto.
const KEY = 'fusta_ansicht_v1';

export const ANSICHTEN = [
  { id: 'normal', label: 'Normal' },
  { id: 'abends', label: 'Ab 20 Uhr groß' },
  { id: 'gross', label: 'Immer groß' },
];

export function ladeAnsicht() {
  try {
    const w = localStorage.getItem(KEY);
    return ANSICHTEN.some((a) => a.id === w) ? w : 'normal';
  } catch { return 'normal'; }
}

/** „Abends" endet um 6, wie der Abend selbst. */
export const istGross = (wahl, stunde) => wahl === 'gross' || (wahl === 'abends' && (stunde >= 20 || stunde < 6));

const wendeAn = () => document.documentElement.classList.toggle('gross', istGross(ladeAnsicht(), new Date().getHours()));

export function merkeAnsicht(wahl) {
  try { localStorage.setItem(KEY, wahl); } catch { /* gilt dann bis zum Neuladen nicht */ }
  wendeAn();
}

/** Vor dem ersten Bild, sonst springt die Seite. Danach jede Minute: um 20 Uhr ist die App meist offen. */
export function starteAnsicht() {
  wendeAn();
  setInterval(wendeAn, 60_000);
  document.addEventListener('visibilitychange', wendeAn);
}
