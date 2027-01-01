import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../../icons/Icon';
import LoadingSpinner from '../../LoadingSpinner';
import { heuteLokal } from '../../../utils/datum';
import AbendRekorde from './AbendRekorde';
import { STANDARD_KATEGORIEN, ladeBoersen, ladeEinstellungen, ladeKatalog, ladeVerkostungen } from '../../../utils/bierboerse';
import { BierDetail } from './bierboerse/BierDetail';
import { BierFormular } from './bierboerse/BierFormular';
import { BilanzAnsicht } from './bierboerse/BilanzAnsicht';
import { BoersenFormular } from './bierboerse/BoersenFormular';
import { BoersenKarte } from './bierboerse/BoersenKarte';
import { EinstellungenFormular } from './bierboerse/EinstellungenFormular';
import { KatalogAnsicht } from './bierboerse/KatalogAnsicht';

export default function BierboerseTab() {
  const [boersen, setBoersen] = useState([]);
  const [katalog, setKatalog] = useState([]);
  const [verkostungen, setVerkostungen] = useState([]);
  const [laden, setLaden] = useState(true);
  const [fehler, setFehler] = useState(null);
  const [offen, setOffen] = useState(null);        // id der geöffneten Börse

  /**
   * Der laufende Abend steht oben.
   *
   * Sonst nach Datum, neueste zuerst. Ein Abend, der HEUTE stattfindet, wird
   * aber vorgezogen — an dem Tag ist er der einzige, den man anfassen will,
   * und er soll nicht erst gesucht werden. Das Datum entscheidet, nicht die
   * id: Abende werden nicht zwingend in der Reihenfolge eingetragen, in der
   * sie stattfinden.
   */
  const sortierteBoersen = useMemo(() => {
    const heute = heuteLokal();
    const istHeute = (x) => String(x.datum || '').slice(0, 10) === heute;
    return [...(boersen || [])].sort((a, b) =>
      (istHeute(b) - istHeute(a))
      || String(b.datum || '').localeCompare(String(a.datum || '')));
  }, [boersen]);
  const [formular, setFormular] = useState(null);  // 'boerse' | 'bier' | {bearbeiten}
  const [ansicht, setAnsicht] = useState('boersen'); // boersen | katalog | bilanz | rekorde
  const [bierOffen, setBierOffen] = useState(null);   // Bier-Detailansicht
  const [einstellungen, setEinstellungen] = useState(
    { modus: 'einfach', kategorien: STANDARD_KATEGORIEN });

  const laden4 = useCallback(async () => {
    setLaden(true); setFehler(null);
    try {
      const [b, k, v, e] = await Promise.all([
        ladeBoersen(), ladeKatalog(), ladeVerkostungen(), ladeEinstellungen(),
      ]);
      setBoersen(b); setKatalog(k); setVerkostungen(v); setEinstellungen(e);
      // DEN LAUFENDEN ABEND GLEICH AUFKLAPPEN.
      // Waehrend eines Abends traegt man mehrfach ein — dann soll die Boerse
      // von heute nicht zugeklappt zwischen den alten stehen. Nur beim ERSTEN
      // Laden setzen: wer danach selbst zuklappt, soll das behalten duerfen.
      setOffen((bisher) => {
        if (bisher != null) return bisher;
        const heute = heuteLokal();
        return (b || []).find((x) => String(x.datum || '').slice(0, 10) === heute)?.id ?? null;
      });
    } catch (e) {
      setFehler(e?.message || 'Die Bierbörsen konnten nicht geladen werden.');
    } finally {
      setLaden(false);
    }
  }, []);

  useEffect(() => { laden4(); }, [laden4]);

  const proBoerse = useMemo(() => {
    const m = new Map();
    for (const v of verkostungen) {
      if (!m.has(v.boerse_id)) m.set(v.boerse_id, []);
      m.get(v.boerse_id).push(v);
    }
    return m;
  }, [verkostungen]);

  if (laden) return <LoadingSpinner message="Lade Bierbörsen…" />;

  if (fehler) {
    return (
      <div className="p-4">
        <div className="modern-card p-5 text-center">
          <Icon name="warning" size={24} strokeWidth={2} className="text-system-orange mx-auto mb-2" />
          <p className="text-text-secondary text-sm mb-1">{fehler}</p>
          <p className="text-caption2 text-text-tertiary mb-4">
            Falls die Tabellen noch fehlen: <code>db/19_bierboerse.sql</code> ausführen.
          </p>
          <button onClick={laden4} className="btn-primary">Erneut versuchen</button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 pb-24 mobile-safe-bottom space-y-4">
      <div className="flex items-center gap-2">
      <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl flex-1 min-w-0">
        {[['boersen', 'Börsen'], ['katalog', 'Alle Biere'], ['bilanz', 'Bilanz'], ['rekorde', 'Rekorde']].map(([id, label]) => (
          <button key={id} onClick={() => setAnsicht(id)}
            className={`flex-1 py-1.5 rounded-lg text-footnote font-semibold transition-colors ${
              ansicht === id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
            {label}
          </button>
        ))}
      </div>
        <button onClick={() => setFormular({ art: 'einstellungen' })}
                className="w-10 h-10 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                aria-label="Einstellungen" title="Einstellungen">
          <Icon name="settings" size={17} strokeWidth={2.2} />
        </button>
      </div>

      {ansicht === 'rekorde' ? (
        <AbendRekorde boersen={boersen} verkostungen={verkostungen} katalog={katalog} />
      ) : ansicht === 'bilanz' ? (
        <BilanzAnsicht boersen={boersen} verkostungen={verkostungen} katalog={katalog} />
      ) : ansicht === 'katalog' ? (
        <KatalogAnsicht katalog={katalog} verkostungen={verkostungen} boersen={boersen}
                        onBier={(b) => setBierOffen(b)} />
      ) : (
        <>
          <button onClick={() => setFormular({ art: 'boerse' })} className="btn-primary w-full">
            <Icon name="plus" size={17} strokeWidth={2.6} className="mr-1.5" />
            Neue Bierbörse
          </button>

          {boersen.length === 0 ? (
            <div className="modern-card p-8 text-center">
              <Icon name="beer" size={30} strokeWidth={1.8} className="text-text-tertiary mx-auto mb-2" />
              <p className="text-text-muted">Noch keine Bierbörse erfasst.</p>
              <p className="text-footnote text-text-tertiary mt-1">
                Lege eine an, dann könnt ihr Biere eintragen und bewerten.
              </p>
            </div>
          ) : sortierteBoersen.map((b) => (
            <BoersenKarte
              key={b.id}
              boerse={b}
              verkostungen={proBoerse.get(b.id) || []}
              katalog={katalog}
              offen={offen === b.id}
              onToggle={() => setOffen(offen === b.id ? null : b.id)}
              onNeuesBier={() => setFormular({ art: 'bier', boerse: b })}
              onBoerseBearbeiten={() => setFormular({ art: 'boerse', boerse: b })}
              onBearbeiten={(v) => setFormular({ art: 'bier', boerse: b, verkostung: v })}
              onBier={(bier) => setBierOffen(bier)}
              onAendern={laden4}
            />
          ))}
        </>
      )}

      {formular?.art === 'boerse' && (
        <BoersenFormular
          boerse={formular.boerse}
          onSchliessen={() => setFormular(null)}
          onFertig={() => { setFormular(null); laden4(); }}
        />
      )}
      {bierOffen && (
        <BierDetail bier={bierOffen} verkostungen={verkostungen} boersen={boersen}
                    katalog={katalog} onSchliessen={() => setBierOffen(null)} />
      )}
      {formular?.art === 'einstellungen' && (
        <EinstellungenFormular
          einstellungen={einstellungen}
          bierKatalog={katalog}
          verkostungen={verkostungen}
          onDatenGeaendert={laden4}
          onSchliessen={() => setFormular(null)}
          onFertig={() => { setFormular(null); laden4(); }}
        />
      )}
      {formular?.art === 'bier' && (
        <BierFormular
          boerse={formular.boerse}
          verkostung={formular.verkostung}
          katalog={katalog}
          verkostungen={verkostungen}
          einstellungen={einstellungen}
          onSchliessen={() => setFormular(null)}
          onFertig={() => { setFormular(null); laden4(); }}
        />
      )}
    </div>
  );
}

