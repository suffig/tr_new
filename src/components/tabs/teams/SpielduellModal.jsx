import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useModal from '../../../hooks/useModal';
import { fmtSterne as fmtRating } from '../../../utils/fc26Catalog';
import { gutschriftFuer } from '../../../utils/sterneCounter';
import Icon from '../../icons/Icon';
import SchnellKnopf from '../../SchnellKnopf';
import { ACCENT, PEOPLE } from './personen';
import { Sterne, SterneWahl, speichereSterne } from './Sterne';
import TeamAnlegen from './TeamAnlegen';

// ── Spielduell ───────────────────────────────────────────────────────────────
// Beide bekommen ein Team, es wird gegeneinander gespielt, danach der Sieger
// eingetragen. Die Ziehungen zaehlen wie bisher fuer die Sammlung; zusaetzlich
// bekommt der SIEGER die Handicap-Gutschrift seines Teams (6 − Sterne, dieselbe
// Regel wie im Alkohol-Tab). Wer mit einem schwachen Team gewinnt, holt also
// mehr — mit einem 5-Sterne-Team nur 1,0.
export function SpielduellModal({ catalog, entwurf, onClose, onConfirm, onEntwurfSpeichern, onEntwurfSichern, onEntwurfVerwerfen }) {
  // Escape schliesst, und der Hintergrund scrollt nicht mit — beides fehlte.
  useModal(onClose);

  const [teams, setTeams] = useState(() => entwurf?.teams || { alexander: null, philip: null });
  const [sieger, setSieger] = useState(() => entwurf?.sieger || null);
  const [waehlt, setWaehlt] = useState(() => (entwurf?.teams?.alexander ? null : 'alexander'));
  const [suche, setSuche] = useState('');
  // Solange ein neues Team angelegt wird, macht die Suche Platz.
  const [legtAn, setLegtAn] = useState(false);
  const sucheRef = useRef(null);

  // Aktueller Stand in einem Ref — der Aufraeum-Effekt unten sieht sonst nur
  // die Werte vom ersten Rendern (stale closure).
  const standRef = useRef({ teams, sieger });
  useEffect(() => { standRef.current = { teams, sieger }; }, [teams, sieger]);

  // Wird das Modal abgeraeumt (Tabwechsel, App zu), ohne dass eingetragen oder
  // bewusst verworfen wurde, bleibt der angefangene Duell-Stand als Entwurf
  // erhalten — genauso wie beim Spiel-Erfassen im Admin-Bereich.
  const abschliessendRef = useRef(false);
  useEffect(() => {
    return () => {
      if (abschliessendRef.current) return;
      const { teams: t, sieger: s } = standRef.current;
      if (t.alexander || t.philip) onEntwurfSichern({ teams: t, sieger: s });
    };
  }, [onEntwurfSichern]);

  useEffect(() => {
    if (!waehlt) return undefined;
    const t = setTimeout(() => sucheRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [waehlt]);

  const treffer = useMemo(() => {
    const q = suche.trim().toLowerCase();
    if (!q) return catalog.slice(0, 40);
    return catalog.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 40);
  }, [catalog, suche]);

  const beideGewaehlt = !!(teams.alexander && teams.philip);
  const siegerTeam = sieger ? teams[sieger] : null;
  const ohneRating = !!siegerTeam && siegerTeam.rating == null;
  const gutschrift = siegerTeam && siegerTeam.rating != null ? gutschriftFuer(siegerTeam.rating) : 0;

  const waehle = (team) => {
    const naechstesLeer = waehlt === 'alexander' && !teams.philip;
    setTeams((prev) => ({ ...prev, [waehlt]: team }));
    setSuche('');
    setWaehlt(naechstesLeer ? 'philip' : null);
  };

  // Wessen Sterne gerade geändert werden. Die Wahl gilt dauerhaft und für
  // beide Handys, nicht nur für dieses Duell.
  const [sterneFuer, setSterneFuer] = useState(null);
  const sterneSetzen = (name, rating) => {
    setSterneFuer(null);
    // Beide Seiten: dasselbe Team kann zweimal dastehen.
    const neu = (t) => (t?.name === name ? { ...t, rating } : t);
    setTeams((prev) => ({ alexander: neu(prev.alexander), philip: neu(prev.philip) }));
    speichereSterne(name, rating);
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Spielduell" className="fixed inset-0 z-[70] modal-schleier flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-bg-primary w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto safe-area-bottom">
        <div className="flex items-center justify-between px-5 py-4 sticky top-0 bg-bg-primary/95 backdrop-blur z-10 border-b border-separator">
          <h2 className="text-lg font-bold text-text-primary">Spielduell</h2>
          <div className="flex items-center gap-2">
            <SchnellKnopf />
            <button onClick={onClose} aria-label="Schließen"
              className="w-10 h-10 rounded-full bg-bg-tertiary text-text-secondary flex items-center justify-center">
              <Icon name="x" size={18} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {PEOPLE.map((p) => {
            const t = teams[p.id];
            const a = ACCENT[p.accent];
            const offen = waehlt === p.id;
            return (
              // Kein <button> als Huelle: die Sterne-Regler sind selbst Buttons,
              // und verschachtelte Buttons sind ungueltiges HTML.
              <div key={p.id}
                className={`w-full rounded-xl px-3 py-2.5 border transition-colors ${offen ? 'border-system-blue/30 bg-system-blue/10' : 'border-border-light bg-bg-secondary'}`}>
                <button type="button" className="w-full text-left"
                  onClick={() => { setWaehlt(offen ? null : p.id); setSuche(''); setSterneFuer(null); setLegtAn(false); }}>
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${a.bar}`} />
                    <span className={`text-caption1 font-semibold flex-shrink-0 ${a.text}`}>{p.name}</span>
                    <span className="ml-auto min-w-0 text-right">
                      {t
                        ? <span className="text-sm font-medium text-text-primary truncate block">{t.name}</span>
                        : <span className="text-sm text-text-tertiary">Team wählen …</span>}
                    </span>
                  </div>
                </button>

                {t && (
                  <button type="button" onClick={() => setSterneFuer(sterneFuer === p.id ? null : p.id)}
                    aria-expanded={sterneFuer === p.id} aria-label={`${t.name}: Sterne ändern`}
                    className="mt-1 w-full min-h-[2.5rem] flex items-center justify-end gap-2">
                    <Sterne rating={t.rating} national={t.national} size={15} />
                    <span className="text-caption1 font-semibold text-system-blue">{t.rating == null ? 'Sterne vergeben' : 'Ändern'}</span>
                  </button>
                )}
                {t && sterneFuer === p.id && (
                  <div className="pt-1 pb-1.5">
                    <SterneWahl wert={t.rating} ohne={t.national} onWahl={(r) => sterneSetzen(t.name, r)} />
                  </div>
                )}
              </div>
            );
          })}

          {waehlt && (
            <div className="rounded-xl border border-border-light bg-bg-secondary p-2">
              {!legtAn && (
                <>
                  <input ref={sucheRef} type="text" value={suche} onChange={(e) => setSuche(e.target.value)}
                    placeholder="Team suchen …" autoComplete="off" className="form-input !py-2 text-sm mb-2" />
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {treffer.map((t) => (
                      <button key={t.name} type="button" onClick={() => waehle(t)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-bg-tertiary text-left">
                        <span className="text-sm text-text-primary truncate min-w-0">{t.name}</span>
                        <span className="flex-shrink-0"><Sterne rating={t.rating} national={t.national} size={11} /></span>
                      </button>
                    ))}
                    {treffer.length === 0 && (
                      <p className="text-footnote text-text-tertiary text-center py-3">Kein Team gefunden.</p>
                    )}
                  </div>
                </>
              )}
              <div className={legtAn ? '' : 'mt-2'}>
                <TeamAnlegen name={suche} katalog={catalog} onAngelegt={waehle} onOffen={setLegtAn} />
              </div>
            </div>
          )}

          {beideGewaehlt && (
            <div>
              <div className="text-caption1 font-semibold text-text-muted mb-1.5">Wer hat gewonnen?</div>
              <div className="grid grid-cols-2 gap-2">
                {PEOPLE.map((p) => {
                  const a = ACCENT[p.accent];
                  const aktiv = sieger === p.id;
                  return (
                    <button key={p.id} type="button" onClick={() => setSieger(p.id)}
                      className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${aktiv ? a.pill : 'bg-bg-tertiary text-text-secondary'}`}>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {siegerTeam && (
            <div className="rounded-xl bg-system-yellow/10 px-3 py-2.5 text-center">
              {ohneRating ? (
                <p className="text-footnote text-text-secondary">
                  Für <strong className="text-text-primary">{siegerTeam.name}</strong> ist kein Rating
                  hinterlegt — es werden keine Sterne gutgeschrieben. Die Ziehungen zählen trotzdem.
                </p>
              ) : (
                <p className="text-footnote text-text-secondary">
                  <strong className="text-text-primary">{PEOPLE.find((p) => p.id === sieger)?.name}</strong>
                  {' gewinnt mit '}
                  <strong className="text-text-primary">{siegerTeam.name}</strong>
                  {' ('}{fmtRating(siegerTeam.rating)}{'★) → '}
                  <strong className="text-system-orange">
                    +{fmtRating(gutschrift)} Sterne
                  </strong>
                  <span className="text-text-tertiary">{' (6 − '}{fmtRating(siegerTeam.rating)}{')'}</span>
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button type="button" disabled={!teams.alexander && !teams.philip}
              onClick={() => { abschliessendRef.current = true; onEntwurfSpeichern({ teams, sieger }); }}
              className="btn-secondary flex-1 disabled:opacity-50">
              Entwurf
            </button>
            <button type="button" disabled={!beideGewaehlt || !sieger}
              onClick={() => { abschliessendRef.current = true; onConfirm({ teams, sieger, gutschrift }); }}
              className="btn-primary flex-1 disabled:opacity-50">
              Eintragen
            </button>
          </div>

          {(teams.alexander || teams.philip) && (
            <button type="button"
              onClick={() => {
                if (!window.confirm('Angefangenes Duell verwerfen?')) return;
                abschliessendRef.current = true;
                onEntwurfVerwerfen();
              }}
              className="btn-compact w-full text-center text-footnote text-text-tertiary py-1">
              Verwerfen
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
