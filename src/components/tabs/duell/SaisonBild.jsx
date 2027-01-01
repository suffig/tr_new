import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import { useSupabaseQuery } from '../../../hooks/useSupabase';
import { getTeamDisplay } from '../../../constants/teams';
import { ladeLokal } from '../../../utils/abende';
import { saisonBild } from '../../../utils/saisonBild';

const B = 1080, H = 1350;
// Fest statt CSS-Variablen: das Bild wird verschickt und kennt kein Farbschema.
const F = { grund: '#0A1119', text: '#FFFFFF', leise: '#8A93A0', matt: '#5A6472', AEK: '#3D9BFF', Real: '#FF453A', marke: '#F4B60B' };
const ganz = (n) => Math.round(n).toLocaleString('de-DE');
const tag = (d) => new Date(d).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

function zeichne(ctx, d, nummer, namen) {
  const mitte = B / 2;
  ctx.fillStyle = F.grund; ctx.fillRect(0, 0, B, H);
  for (const [x, y, farbe, kraft] of [[170, 170, F.AEK, 0.28], [920, 240, F.Real, 0.24]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 460);
    g.addColorStop(0, farbe); g.addColorStop(1, 'rgba(10,17,25,0)');
    ctx.globalAlpha = kraft; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 460, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const schrift = (gr, dicke) => { ctx.font = `${dicke} ${gr}px -apple-system, "Segoe UI", Roboto, sans-serif`; };
  const text = (t, x, y, gr, farbe, { dicke = '700', wo = 'center', max = Infinity } = {}) => {
    ctx.textAlign = wo; ctx.fillStyle = farbe;
    schrift(gr, dicke);
    while (ctx.measureText(t).width > max && gr > 18) schrift(--gr, dicke);
    ctx.fillText(t, x, y);
  };

  text(nummer ? `SAISON ${nummer}` : d.version, mitte, 140, 78, F.text, { dicke: '800' });
  const zeitraum = tag(d.von) === tag(d.bis) ? tag(d.von) : `${tag(d.von)} bis ${tag(d.bis)}`;
  text(`${d.version} · ${zeitraum}`, mitte, 192, 32, F.leise, { dicke: '600', max: 940 });

  const links = 285, rechts = B - 285;
  for (const [team, x] of [['AEK', links], ['Real', rechts]]) {
    text(namen[team], x, 290, 42, F[team], { max: 440 });
    text(getTeamDisplay(team, d.version), x, 332, 26, F.leise, { dicke: '600', max: 440 });
    text(String(d.siege[team]), x, 470, 140, F[team], { dicke: '800' });
  }
  text(':', mitte, 460, 92, F.matt);
  text(`${d.spiele} ${d.spiele === 1 ? 'Spiel' : 'Spiele'}${d.remis ? ` · ${d.remis} Remis` : ''}`, mitte, 535, 32, F.leise, { dicke: '600' });

  // Zwei Werte nebeneinander, jeder in der Farbe seiner Seite.
  const paar = (je, einheit = '') => ({ paar: [`${ganz(je.AEK)}${einheit}`, `${ganz(je.Real)}${einheit}`] });
  const hat = (je) => je.AEK > 0 || je.Real > 0;
  const zeilen = [
    ['Tore', paar(d.tore)],
    d.hoechster && ['Höchster Sieg', { wert: `${d.hoechster.stand}  ${namen[d.hoechster.sieger]}`, farbe: F[d.hoechster.sieger] }],
    d.torreichstes && ['Torreichstes Spiel', { wert: d.torreichstes.stand }],
    d.serie.laenge > 1 && ['Längste Siegesserie', { wert: `${d.serie.laenge}× ${d.serie.seite ? namen[d.serie.seite] : 'beide'}`, farbe: F[d.serie.seite] }],
    d.torjaeger && ['Torschützenkönig', { wert: `${d.torjaeger.name} (${d.torjaeger.anzahl})` }],
    d.sds && ['Am öftesten Spieler des Spiels', { wert: `${d.sds.name} (${d.sds.anzahl})` }],
    hat(d.echtgeld) && ['Echtgeld verspielt', paar(d.echtgeld, ' €')],
    hat(d.bier) && ['Biere', paar(d.bier)],
    hat(d.schnaps) && ['Schnäpse und Shots', paar(d.schnaps)],
  ].filter(Boolean);

  const oben = 585, hoehe = Math.min(88, 650 / zeilen.length);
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

  text(new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' }), 90, H - 50, 28, F.matt, { dicke: '600', wo: 'left' });
  text('90PROOF', B - 90, H - 50, 32, F.marke, { dicke: '800', wo: 'right' });
}

/** @param {React.ReactNode} props.gesamt das Bild ueber alle Saisons */
export default function SaisonBild({ matches, players, sds, nummern, aekName, realName, gesamt }) {
  const { data: transactions, loading } = useSupabaseQuery('transactions', '*', { skipFifaFilter: true });
  const saisons = useMemo(() => [...new Set((matches || []).map((m) => m.fifa_version || 'FC25'))]
    .sort((a, b) => (nummern.get(b) ?? 0) - (nummern.get(a) ?? 0)), [matches, nummern]);
  const [wahl, setWahl] = useState(null);
  const version = wahl ?? saisons[0] ?? 'alle';
  const [abend, setAbend] = useState(ladeLokal);
  useEffect(() => {
    const neu = () => setAbend(ladeLokal());
    window.addEventListener('abend-log-geaendert', neu);
    return () => window.removeEventListener('abend-log-geaendert', neu);
  }, []);

  const d = useMemo(() => (version === 'alle' ? null
    : saisonBild(version, { matches, players, sds, transactions, abend })),
  [version, matches, players, sds, transactions, abend]);

  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !d) return;
    c.width = B; c.height = H;
    zeichne(c.getContext('2d'), d, nummern.get(version), { AEK: aekName, Real: realName });
  }, [d, version, nummern, aekName, realName]);

  const datei = `90proof-${version.toLowerCase()}.png`;
  const sichern = () => {
    const a = document.createElement('a');
    a.download = datei;
    a.href = canvasRef.current.toDataURL('image/png');
    a.click();
    toast.success('Als Bild gesichert');
  };
  const teilen = async () => {
    try {
      const blob = await new Promise((ok) => canvasRef.current.toBlob(ok, 'image/png'));
      const f = new File([blob], datei, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: `90Proof ${version}` });
      else sichern();
    } catch (e) {
      if (e?.name !== 'AbortError') toast.error('Konnte nicht geteilt werden.');
    }
  };

  return (
    <div className="space-y-4">
      {saisons.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Welche Saison">
          {[...saisons, 'alle'].map((v) => (
            <button key={v} type="button" onClick={() => setWahl(v)} aria-pressed={version === v}
                    className={`min-h-[40px] px-4 rounded-full text-footnote font-semibold ${
                      version === v ? 'bg-text-primary text-bg-primary' : 'bg-bg-tertiary text-text-secondary'}`}>
              {v === 'alle' ? 'Alle Saisons' : v}
            </button>
          ))}
        </div>
      )}
      {version === 'alle' ? gesamt : (
        <>
          <div className="modern-card p-3">
            <canvas ref={canvasRef} role="img" aria-label={`Rückblick ${version} als Bild`}
                    className="w-full h-auto rounded-xl" style={{ aspectRatio: '1080 / 1350' }} />
          </div>
          <div className="flex gap-3">
            <button onClick={teilen} disabled={loading} className="flex-1 btn-primary inline-flex items-center justify-center gap-2">
              <Icon name="share" size={16} strokeWidth={2.4} /> Teilen
            </button>
            <button onClick={sichern} disabled={loading} className="flex-1 btn-secondary">Sichern</button>
          </div>
        </>
      )}
    </div>
  );
}
