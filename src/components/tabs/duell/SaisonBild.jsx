import { useEffect, useMemo, useRef, useState } from 'react';
import BildKnoepfe from '../../bild/BildKnoepfe';
import { B, F, H, beginneBild, zeichneFuss, zeichneZeilen } from '../../bild/rahmen';
import { useSupabaseQuery } from '../../../hooks/useSupabase';
import { getTeamDisplay } from '../../../constants/teams';
import { ladeLokal } from '../../../utils/abende';
import { saisonBild } from '../../../utils/saisonBild';

const ganz = (n) => Math.round(n).toLocaleString('de-DE');
const tag = (d) => new Date(d).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

function zeichne(ctx, d, nummer, namen) {
  const mitte = B / 2;
  const text = beginneBild(ctx);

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

  zeichneZeilen(ctx, text, zeilen, 585, 650);
  zeichneFuss(text);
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

  return (
    <div className="space-y-4">
      {saisons.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Welche Saison">
          {[...saisons, 'alle'].map((v) => (
            <button key={v} type="button" onClick={() => setWahl(v)} aria-pressed={version === v}
                    className={`min-h-[2.5rem] px-4 rounded-full text-footnote font-semibold ${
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
          <BildKnoepfe canvasRef={canvasRef} datei={`90proof-${version.toLowerCase()}.png`} titel={`90Proof ${version}`} gesperrt={loading} />
        </>
      )}
    </div>
  );
}
