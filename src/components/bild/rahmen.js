/** Gemeinsamer Aufbau der Bilder zum Verschicken: Saison und Abend. */
export const B = 1080, H = 1350;
// Fest statt CSS-Variablen: das Bild wird verschickt und kennt kein Farbschema.
export const F = { grund: '#0A1119', text: '#FFFFFF', leise: '#8A93A0', matt: '#5A6472', AEK: '#3D9BFF', Real: '#FF453A', marke: '#F4B60B' };

/** Hintergrund malen. @returns die Schreibfunktion; `max` verkleinert, was nicht passt */
export function beginneBild(ctx) {
  ctx.fillStyle = F.grund; ctx.fillRect(0, 0, B, H);
  for (const [x, y, farbe, kraft] of [[170, 170, F.AEK, 0.28], [920, 240, F.Real, 0.24]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 460);
    g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(10,17,25,0)');
    ctx.globalAlpha = kraft; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 460, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const schrift = (gr, dicke) => { ctx.font = `${dicke} ${gr}px -apple-system, "Segoe UI", Roboto, sans-serif`; };
  return (t, x, y, gr, farbe, { dicke = '700', wo = 'center', max = Infinity } = {}) => {
    ctx.textAlign = wo; ctx.fillStyle = farbe;
    schrift(gr, dicke);
    while (ctx.measureText(t).width > max && gr > 18) schrift(--gr, dicke);
    ctx.fillText(t, x, y);
  };
}

/**
 * Tabelle: links der Name, rechts ein Wert oder zwei, jeder in der Farbe seiner Seite.
 * @param {[string, {paar?: string[], wert?: string, farbe?: string}][]} zeilen
 */
export function zeichneZeilen(ctx, text, zeilen, oben, platz) {
  const hoehe = Math.min(88, platz / zeilen.length);
  zeilen.forEach(([name, w], i) => {
    const y = oben + i * hoehe;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(90, y, B - 180, 2);
    const grund = y + hoehe / 2 + 12;
    text(name, 90, grund, 32, F.leise, { dicke: '600', wo: 'left', max: 470 });
    if (w.paar) {
      text(w.paar[1], B - 90, grund, 38, F.Real, { wo: 'right' });
      const b1 = ctx.measureText(w.paar[1]).width;
      text(':', B - 90 - b1 - 18, grund, 38, F.matt, { wo: 'right' });
      text(w.paar[0], B - 90 - b1 - 46, grund, 38, F.AEK, { wo: 'right' });
    } else {
      text(w.wert, B - 90, grund, 38, w.farbe || F.text, { wo: 'right', max: 420 });
    }
  });
}

export function zeichneFuss(text) {
  text(new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }), 90, H - 50, 28, F.matt, { dicke: '600', wo: 'left' });
  text('90PROOF', B - 90, H - 50, 32, F.marke, { dicke: '800', wo: 'right' });
}
