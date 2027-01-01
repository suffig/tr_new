import { useRef, useState } from 'react';
import { hapticLight } from '../utils/feedback';
import { richtung, schwelle, weg } from '../utils/wischen';
import Icon from './icons/Icon';

/**
 * Zeile, die man zur Seite wischen kann. Nur eine Abkürzung: dieselben Knöpfe
 * stehen weiter in der Zeile, für Maus, Tastatur und Vorlesen.
 *
 * @param links   nach links gewischt: { text, icon, tun }, rot
 * @param rechts  nach rechts gewischt: dasselbe, blau
 */
export default function Wischzeile({ links, rechts, className = '', children }) {
  const [dx, setDx] = useState(0);
  const start = useRef(null);
  const gewischt = useRef(false);
  const breite = () => start.current?.breite || 320;
  const aktion = dx < 0 ? links : rechts;
  const bereit = Math.abs(dx) >= schwelle(breite());

  const beginn = (e) => {
    gewischt.current = false;
    if (e.touches.length > 1 || e.target.closest('input, select, textarea')) { start.current = null; return; }
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, breite: e.currentTarget.offsetWidth, achse: null, ueber: false };
  };
  const zieh = (e) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0];
    const x = t.clientX - s.x;
    if (!s.achse) s.achse = richtung(x, t.clientY - s.y);
    if (s.achse !== 'x') return;
    gewischt.current = true;
    const neu = weg(x, s.breite, { links, rechts });
    const ueber = Math.abs(neu) >= schwelle(s.breite);
    if (ueber && !s.ueber) hapticLight();
    s.ueber = ueber;
    setDx(neu);
  };
  const ende = (e) => {
    const s = start.current;
    const tun = e.type === 'touchend' && s?.ueber ? aktion?.tun : null;
    start.current = null;
    setDx(0);
    tun?.();
  };

  return (
    <div className={`wischzeile ${className}`} data-wischen
         onTouchStart={beginn} onTouchMove={zieh} onTouchEnd={ende} onTouchCancel={ende}
         // Nach dem Wischen kommt sonst noch ein Klick auf den Knopf unter dem Finger.
         onClickCapture={(e) => { if (gewischt.current) { e.preventDefault(); e.stopPropagation(); gewischt.current = false; } }}>
      {dx !== 0 && aktion && (
        <div aria-hidden="true" style={{ width: Math.abs(dx), [dx < 0 ? 'right' : 'left']: 0 }}
             className={`wisch-streifen ${dx < 0 ? 'bg-system-red justify-end' : 'bg-system-blue'} ${bereit ? 'bereit' : ''}`}>
          <span><Icon name={aktion.icon} size={18} strokeWidth={2.2} />{aktion.text}</span>
        </div>
      )}
      <div className={`wisch-inhalt ${dx === 0 ? 'ruht' : ''}`} style={dx ? { transform: `translateX(${dx}px)` } : undefined}>
        {children}
      </div>
    </div>
  );
}

/** Nur, wo man wirklich wischen kann. */
export function Wischhinweis({ children }) {
  return <p className="hidden [@media(pointer:coarse)]:block px-1 mt-2 text-caption2 text-text-tertiary">{children}</p>;
}
