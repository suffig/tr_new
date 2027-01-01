// Haptik + kleine Feier-Effekte.
//
// Beides ist bewusst "best effort": die Vibration-API kennt iOS Safari nicht,
// und wer Bewegung reduziert haben will, bekommt gar nichts. Nie darf ein
// fehlendes Feature einen Ablauf blockieren — alle Funktionen sind no-ops,
// wenn die Umgebung sie nicht unterstuetzt.

const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

/** Kurzer Tap — fuer Zaehler, Stepper, Auswahl. */
export function hapticLight() {
  if (!canVibrate() || reduceMotion()) return;
  try { navigator.vibrate(10); } catch { /* ignore */ }
}

/** Bestaetigung — fuer erfolgreiches Speichern. */
export function hapticSuccess() {
  if (!canVibrate() || reduceMotion()) return;
  try { navigator.vibrate([12, 40, 22]); } catch { /* ignore */ }
}

/** Fehler — kurzes doppeltes Brummen. */
export function hapticError() {
  if (!canVibrate() || reduceMotion()) return;
  try { navigator.vibrate([30, 50, 30]); } catch { /* ignore */ }
}

const CONFETTI_COLORS = ['--system-green', '--system-blue', '--system-orange', '--system-yellow', '--system-red'];

/**
 * Dezenter Konfetti-Ausbruch aus der Bildschirmmitte.
 * Reines DOM, keine Bibliothek; raeumt sich selbst wieder ab.
 */
export function celebrate({ pieces = 28 } = {}) {
  if (typeof document === 'undefined' || reduceMotion()) return;

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;';

  const styles = getComputedStyle(document.documentElement);
  for (let i = 0; i < pieces; i++) {
    const el = document.createElement('span');
    const color = styles.getPropertyValue(
      CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    ).trim() || '#F4B60B';   // Notfallwert = Markenbernstein
    const angle = (Math.PI * 2 * i) / pieces + Math.random() * 0.4;
    const distance = 90 + Math.random() * 150;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 60; // leicht nach oben versetzt
    const size = 6 + Math.random() * 5;

    el.style.cssText = [
      'position:absolute', 'left:50%', 'top:45%',
      `width:${size}px`, `height:${size * 0.6}px`,
      `background:${color}`,
      `border-radius:${Math.random() > 0.5 ? '2px' : '50%'}`,
      'opacity:1',
      'will-change:transform,opacity',
    ].join(';');

    layer.appendChild(el);
    // Animation erst nach dem Einhaengen starten
    requestAnimationFrame(() => {
      el.animate(
        [
          { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 540 - 270}deg)`, opacity: 0 },
        ],
        {
          duration: 900 + Math.random() * 500,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'forwards',
        }
      );
    });
  }

  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1700);
}

/**
 * Ein grosser Satz in der Bildschirmmitte, kurz und ohne etwas zu sperren:
 * Tippen geht durch ihn hindurch. Mehrere Anlaesse zugleich stehen untereinander
 * in einer Einblendung statt uebereinander. Mit „Bewegung reduzieren" blendet er
 * nur ein und aus.
 * @param {{titel: string, zusatz?: string}[]} anlaesse
 */
export function feiere(anlaesse) {
  if (typeof document === 'undefined' || !anlaesse.length) return;
  document.querySelector('[data-feier]')?.remove();
  const ruhig = reduceMotion();

  const feld = document.createElement('div');
  feld.dataset.feier = '';
  feld.setAttribute('role', 'status');
  feld.className = 'feier';
  const kasten = document.createElement('div');
  kasten.className = 'feier-kasten';
  for (const { titel, zusatz } of anlaesse.slice(0, 3)) {
    const t = document.createElement('div');
    t.className = 'feier-titel';
    t.textContent = titel;
    kasten.append(t);
    if (!zusatz) continue;
    const z = document.createElement('div');
    z.className = 'feier-zusatz';
    z.textContent = zusatz;
    kasten.append(z);
  }
  feld.append(kasten);
  document.body.append(feld);

  const weg = { opacity: 0, transform: 'scale(0.96)' };
  const da = { opacity: 1, transform: 'scale(1)' };
  const dauer = 1900 + 500 * (Math.min(anlaesse.length, 3) - 1);
  const lauf = kasten.animate?.(ruhig
    ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }]
    : [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.12 },
      { ...da, offset: 0.2 }, { ...da, offset: 0.85 }, weg],
  { duration: dauer, easing: 'ease-out', fill: 'forwards' });
  if (lauf) lauf.onfinish = () => feld.remove();
  window.setTimeout(() => feld.remove(), dauer + 200);
  celebrate({ pieces: 44 });
  hapticSuccess();
}
