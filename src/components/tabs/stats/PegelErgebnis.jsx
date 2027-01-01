import { useEffect, useMemo, useState } from 'react';
import { useIchBin } from '../../../hooks/useIchBin';
import { useSupabaseQuery } from '../../../hooks/useSupabase';
import { ladeAlle } from '../../../utils/abende';
import { jeStufe, kipppunkt, spieleMitPegel } from '../../../utils/pegel';
import { dez, dezKurz } from '../../../utils/zahlen';
import Kopierschritt from '../../admin/Kopierschritt';

const PERSONEN = [
  { key: 'alexander', id: 1, name: 'Alexander', kg: 110, farbe: 'text-system-blue', balken: 'bg-system-blue' },
  { key: 'philip', id: 2, name: 'Philip', kg: 105, farbe: 'text-system-red', balken: 'bg-system-red' },
];
const prozent = (q) => `${Math.round(q * 100)} %`;

function Satz({ name, k }) {
  if (!k) return <>Noch kein klarer Unterschied.</>;
  const grenze = `${dezKurz(k.ab)} ‰`;
  return <>{name} gewinnt unter {grenze} {prozent(k.darunter)} der Spiele, darüber {prozent(k.darueber)}.</>;
}

/** Promille gegen Ergebnis: Siegquote je Pegelstufe, für beide. */
export default function PegelErgebnis({ matches }) {
  const { data: manager } = useSupabaseQuery('manager', '*');
  const { darfEintragen } = useIchBin();
  const [log, setLog] = useState(null);
  useEffect(() => {
    let gilt = true;
    ladeAlle(['bier', 'shot20', 'shot40', 'schnaps']).then((r) => { if (gilt) setLog(r.liste); });
    return () => { gilt = false; };
  }, []);

  const personen = PERSONEN.map((p) => {
    const m = (manager || []).find((x) => x.id === p.id);
    return { ...p, name: m?.name || p.name, kg: m?.gewicht || p.kg };
  });
  const [kgA, kgP] = personen.map((p) => p.kg);
  const { spiele, genau } = useMemo(
    () => spieleMitPegel({ matches: matches || [], ereignisse: log || [], gewichte: { alexander: kgA, philip: kgP } }),
    [matches, log, kgA, kgP]);
  const anzahl = spiele.length / 2;

  if (!log) return <div className="modern-card text-footnote text-text-tertiary">Wird gerechnet …</div>;
  // Nur solange db/39 nicht eingespielt ist.
  const einrichten = darfEintragen && matches?.length > 0 && !('eingetragen_am' in matches[0]) && (
    <div className="modern-card">
      <Kopierschritt lade={() => import('../../../../db/39_uhrzeit_und_live.sql?raw')}>
        Spiele haben noch keine Uhrzeit. Einmal das SQL in Supabase ausführen, dann zählt ab dem nächsten Spiel der Pegel genau zu diesem Zeitpunkt.
      </Kopierschritt>
    </div>
  );
  if (!anzahl) {
    return (
      <div className="space-y-3">
        <div className="modern-card text-footnote text-text-secondary">
          Hier steht, wie ihr mit wie viel Promille spielt. Dafür braucht es Abende mit Spielen und eingetragenen Getränken.
        </div>
        {einrichten}
      </div>
    );
  }
  return (
    <div className="space-y-3" data-pegel>
      {personen.map((p) => (
        <div key={p.key} className="modern-card">
          <h3 className={`karten-titel ${p.farbe}`}>{p.name}</h3>
          <p className="text-footnote text-text-secondary mt-0.5 mb-3"><Satz name={p.name} k={kipppunkt(spiele, p.key)} /></p>
          <div className="space-y-2.5">
            {jeStufe(spiele, p.key).map((s) => (
              <div key={s.text}>
                <div className="flex items-baseline gap-2 text-footnote">
                  <span className="text-text-primary flex-1">{s.text}</span>
                  <span className="text-caption2 text-text-tertiary num-tabular">
                    {s.anzahl} {s.anzahl === 1 ? 'Spiel' : 'Spiele'}, {dez(s.tore, 1)} Tore
                  </span>
                  <span className="font-semibold text-text-primary num-tabular w-12 text-right">{prozent(s.quote)}</span>
                </div>
                <div className="h-2 rounded-full bg-bg-tertiary overflow-hidden mt-1">
                  <div className={`h-full rounded-full ${p.balken}`} style={{ width: `${s.quote * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-caption1 text-text-tertiary px-1">
        Siegquote aus {anzahl} {anzahl === 1 ? 'Spiel' : 'Spielen'} an Abenden mit eingetragenen Getränken.
        {genau < anzahl && ` Bei ${anzahl - genau} davon fehlt die Uhrzeit, dort zählt der Höchstwert des Abends.`}
      </p>
      {einrichten}
    </div>
  );
}
