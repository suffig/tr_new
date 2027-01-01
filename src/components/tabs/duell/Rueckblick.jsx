import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { gesamtBilanz, toreJeSpiel } from '../../../utils/duell';
import { heuteLokal } from '../../../utils/datum';
import Icon from '../../icons/Icon';

// Shareable season-recap image drawn on a canvas (portrait 1080x1350).
export function WrappedView({ d, aekName, realName }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !d.total) return;
    const W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const cx = W / 2;
    const font = (size, weight = '700') => `${weight} ${size}px -apple-system, "Segoe UI", Roboto, sans-serif`;

    // Background + accent orbs
    ctx.fillStyle = '#0A1119'; ctx.fillRect(0, 0, W, H);
    const orb = (x, y, r, color, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(10,17,25,0)');
      ctx.globalAlpha = alpha; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    };
    orb(170, 170, 460, '#3D9BFF', 0.28);
    orb(920, 240, 460, '#FF453A', 0.24);

    const at = (t, x, y, size, color, weight = '700', align = 'center') => {
      ctx.fillStyle = color; ctx.textAlign = align; ctx.font = font(size, weight);
      ctx.fillText(t, x, y);
    };

    // Header
    at('DAS DUELL', cx, 160, 78, '#FFFFFF', '800');
    at('90PROOF · Rückblick', cx, 214, 34, '#8A93A0', '600');

    // Scoreboard
    //
    // g statt d: der BILDSCHIRM rechnet mit gesamtBilanz(), also samt der
    // sieben Altsaisons, die nur als gezaehlte Bilanz vorliegen. Das Bild
    // nahm dagegen nur `d` — die Saisons mit Einzelspielen. Auf demselben
    // Schirm stand damit "950 Spiele", und das Bild zum Teilen sagte "142".
    //
    // Der Torschuetzenkoenig unten kommt aus den Spielerzeilen und deckt
    // ebenfalls alle Saisons ab; mit `d` passte er zu keiner Zahl darueber.
    const g = gesamtBilanz(d);
    const lx = 285, rx = W - 285;
    at(aekName, lx, 360, 42, '#3D9BFF', '700');
    at(realName, rx, 360, 42, '#FF453A', '700');
    at(String(g.aekW), lx, 510, 150, '#3D9BFF', '800');
    at(String(g.realW), rx, 510, 150, '#FF453A', '800');
    at(':', cx, 505, 100, '#5A6472', '700');
    at(`${g.total} Spiele · ${g.draws} Remis`, cx, 585, 34, '#8A93A0', '600');
    // Woher die Zahlen kommen. Höchster Sieg, Preisgeld und Serie lassen sich
    // nur aus erfassten Einzelspielen bilden — ohne diesen Hinweis behauptet
    // das Bild, alles beziehe sich auf denselben Satz Spiele.
    if (g.gezaehlt > 0) {
      at(`${g.erfasst} erfasst · ${g.gezaehlt} gezählt`, cx, 630, 26, '#5A6472', '600');
    }

    // Stat rows
    let y = 720;
    const rowH = 104;
    const row = (label, value, valueColor = '#FFFFFF') => {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(90, y - 54); ctx.lineTo(W - 90, y - 54); ctx.stroke();
      at(label, 90, y, 34, '#8A93A0', '600', 'left');
      at(value, W - 90, y, 40, valueColor, '700', 'right');
      y += rowH;
    };
    // Mit Tausenderpunkt wie auf dem Bildschirm — dort steht '2.079'.
    row('Torverhältnis', `${g.aekG.toLocaleString('de-DE')} : ${g.realG.toLocaleString('de-DE')}`);
    // Nicht durch g.total teilen: aus FC15/FC16 sind keine Tore ueberliefert,
    // ihre Spiele zaehlen aber mit. Dieselbe Rechnung wie auf dem Bildschirm.
    row('Ø Tore / Spiel', toreJeSpiel(g).toFixed(1).replace('.', ','));
    if (d.biggest.margin >= 0) {
      row('Höchster Sieg', `${d.biggest.score}  ${d.biggest.winner === 'AEK' ? aekName : realName}`,
        d.biggest.winner === 'AEK' ? '#3D9BFF' : '#FF453A');
    }
    if (d.topScorer) row('Torschützenkönig', `${d.topScorer.name} (${d.topScorer.goals})`);
    const pd = d.prizeA - d.prizeR;
    row('Preisgeld-Saldo', pd === 0 ? '±0 €' : `${pd > 0 ? '+' : ''}${pd.toLocaleString('de-DE')} € ${pd > 0 ? aekName : realName}`,
      pd === 0 ? '#8A93A0' : pd > 0 ? '#3D9BFF' : '#FF453A');
    if (d.streak) row('Aktuelle Serie', `${d.streak.len}× ${d.streak.who === 'AEK' ? aekName : realName}`,
      d.streak.who === 'AEK' ? '#3D9BFF' : '#FF453A');


    // Footer
    at(new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }), 90, H - 70, 30, '#5A6472', '600', 'left');
    at('90PROOF', W - 90, H - 70, 34, '#F4B60B', '800', 'right'); // Markenbernstein (Canvas kennt keine CSS-Variablen)
  }, [d, aekName, realName]);

  const filename = `fusta-rueckblick-${heuteLokal()}.png`;

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast.success('Rückblick gespeichert');
  };

  const share = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: '90Proof Rückblick' });
      } else {
        save();
      }
    } catch { /* user cancelled */ }
  };

  if (!d.total) {
    return (
      <div className="text-center py-16">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-system-green/12 text-system-green flex items-center justify-center">
          <Icon name="star" size={30} strokeWidth={1.8} />
        </div>
        <p className="text-text-muted">Noch kein Rückblick möglich.</p>
        <p className="text-footnote text-text-tertiary mt-1">Nach den ersten Spielen entsteht hier eure teilbare Grafik.</p>
      </div>
    );
  }

  // canShare OHNE Datei zu fragen sagt wenig: Desktop-Browser melden hier
  // true, koennen aber keine Dateien teilen. Deshalb wird beim Klick mit der
  // fertigen Datei geprueft und sonst auf Sichern zurueckgefallen — genauso
  // wie beim Abend-Bild. Der Knopf steht damit IMMER da; vorher verschwand er
  // auf dem Rechner ganz, und die Ansicht bestand aus einem Bild und einem
  // einzigen Wort.
  return (
    <div className="space-y-4">
      <div className="modern-card p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="karten-titel">Alle Saisons</span>
          <span className="text-caption2 text-text-tertiary">{d.total} Spiele</span>
        </div>
        <p className="text-caption2 text-text-tertiary mt-0.5">
          Die ganze Bilanz als Bild zum Verschicken.
        </p>
      </div>

      <div className="modern-card p-3">
        <canvas ref={canvasRef} className="w-full h-auto rounded-xl" style={{ aspectRatio: '1080 / 1350' }} />
      </div>

      <div className="flex gap-3">
        <button onClick={share} className="flex-1 btn-primary inline-flex items-center justify-center gap-2">
          <Icon name="share" size={16} strokeWidth={2.4} /> Teilen
        </button>
        <button onClick={save} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-bg-tertiary text-text-primary font-medium">
          Sichern
        </button>
      </div>
    </div>
  );
}
