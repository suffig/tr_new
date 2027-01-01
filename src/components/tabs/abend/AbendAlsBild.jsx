import { useEffect, useRef } from 'react';
import { getTeamDisplay } from '../../../constants/teams';
import { abendZeilen } from '../../../utils/abendZeilen';
import Dialog from '../../admin/Dialog';
import BildKnoepfe from '../../bild/BildKnoepfe';
import { B, F, H, beginneBild, zeichneFuss, zeichneZeilen } from '../../bild/rahmen';

function zeichne(ctx, a, zeilen, namen) {
  const mitte = B / 2;
  const text = beginneBild(ctx);
  const d = new Date(`${a.datum}T12:00:00`);
  text(d.toLocaleDateString('de-DE', { weekday: 'long' }).toUpperCase(), mitte, 140, 78, F.text, { dicke: '800' });
  text(d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), mitte, 192, 32, F.leise, { dicke: '600' });

  const n = a.spiele.length;
  for (const [team, x, siege] of [['AEK', 285, a.bilanz.aek], ['Real', B - 285, a.bilanz.real]]) {
    text(namen[team], x, 290, 42, F[team], { max: 440 });
    text(getTeamDisplay(team), x, 332, 26, F.leise, { dicke: '600', max: 440 });
    if (n) text(String(siege), x, 470, 140, F[team], { dicke: '800' });
  }
  if (n) text(':', mitte, 460, 92, F.matt);
  text(n ? `${n} ${n === 1 ? 'Spiel' : 'Spiele'}` : 'Ohne Spiel', mitte, n ? 535 : 440, 32, F.leise, { dicke: '600' });
  if (zeilen.length) zeichneZeilen(ctx, text, zeilen, 585, 650);
  zeichneFuss(text);
}

/** Ein Abend als Bild zum Verschicken. */
export default function AbendAlsBild({ abend, getrunken, gewichte, namen, onClose }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current;
    c.width = B; c.height = H;
    zeichne(c.getContext('2d'), abend, abendZeilen(abend, getrunken, gewichte), namen);
  }, [abend, getrunken, gewichte, namen]);
  return (
    <Dialog titel="Abend als Bild" onClose={onClose}>
      <canvas ref={canvasRef} role="img" aria-label="Der Abend als Bild" className="w-full h-auto rounded-xl mb-4"
              style={{ aspectRatio: `${B} / ${H}` }} />
      <BildKnoepfe canvasRef={canvasRef} datei={`90proof-${abend.datum}.png`} titel="90Proof" />
    </Dialog>
  );
}
