import { Fragment, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { PERSONEN, ZAHLER, abendText, bestenListe, boersenStatistik, rechnung } from '../../../../utils/bierboerse';
import { supabaseDb } from '../../../../utils/supabase';
import Icon from '../../../icons/Icon';
import TeamLogo from '../../../TeamLogo';
import Wischzeile from '../../../Wischzeile';
import AbendBild from '../AbendBild';
import { TrinkVerlauf } from '../BierVerlauf';
import { Kruege } from './Bausteine';
import { datum, euro, note, prozent } from './formate';

/** Eine Börse: Kopfzahlen, aufklappbar zur Bestenliste. */
export function BoersenKarte({ boerse, verkostungen, katalog, offen, onToggle, onNeuesBier, onBearbeiten, onBoerseBearbeiten, onBier, onAendern }) {
  const stat = useMemo(() => boersenStatistik(verkostungen, katalog), [verkostungen, katalog]);
  const beste = useMemo(() => bestenListe(verkostungen, katalog), [verkostungen, katalog]);
  const kasse = useMemo(() => rechnung(verkostungen), [verkostungen]);

  // Reihenfolge der Bierliste. 'note' zeigt die Bestenliste, 'reihe' die
  // Eingabereihenfolge — beides gab es vorher, aber als zwei getrennte
  // Listen derselben Biere.
  const [bierSort, setBierSort] = useState('note');
  const [bildOffen, setBildOffen] = useState(false);

  /**
   * Die Biere dieser Boerse, in der gewaehlten Reihenfolge.
   *
   * `bestenListe` liefert die Verkostungen samt Bier und Gesamtnote und ist
   * bereits nach Note sortiert. Fuer die Eingabereihenfolge wird dieselbe
   * Liste nach id sortiert — nicht die rohen Verkostungen genommen, sonst
   * fehlten Bier und Note, die die Zeile anzeigt.
   */
  const sortierteBiere = useMemo(() => {
    if (bierSort === 'note') return beste;
    return [...beste].sort((a, b) => (a.id || 0) - (b.id || 0));
  }, [beste, bierSort]);

  // Boerse loeschen. Die Verkostungen haengen per ON DELETE CASCADE daran und
  // gehen mit — deshalb steht die Zahl in der Rueckfrage, sonst loescht man
  // ahnungslos einen ganzen Abend.
  const boerseLoeschen = async () => {
    const anzahl = verkostungen.length;
    if (!window.confirm(
      `„${boerse.name}“ wirklich löschen?\n\n`
      + (anzahl === 0
        ? 'Auf dieser Börse steht noch kein Bier.'
        : `${anzahl} ${anzahl === 1 ? 'eingetragenes Bier' : 'eingetragene Biere'} werden `
          + 'mitgelöscht. Im Katalog bleiben die Biere erhalten.')
      + '\n\nDas lässt sich nicht rückgängig machen.'
    )) return;
    const { error } = await supabaseDb.delete('bierboersen', boerse.id);
    if (error) toast.error('Konnte nicht gelöscht werden.');
    else { toast.success('Bierbörse gelöscht.'); onAendern(); }
  };

  // Abend verschicken. `navigator.share` oeffnet das Teilen-Menue des
  // Telefons — wohin es geht, entscheidet ihr dort, die App verschickt
  // nichts von sich aus. Auf dem Rechner gibt es das meist nicht, dort
  // landet der Text in der Zwischenablage.
  const teilen = async () => {
    const text = abendText(boerse, verkostungen, katalog);
    try {
      if (navigator.share) {
        await navigator.share({ title: boerse.name, text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success('In die Zwischenablage kopiert.');
      }
    } catch (e) {
      // Abbrechen im Teilen-Menue ist kein Fehler und braucht keine Meldung.
      if (e?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        toast.success('In die Zwischenablage kopiert.');
      } catch {
        toast.error('Konnte nicht geteilt werden.');
      }
    }
  };

  const loeschen = async (v) => {
    if (!window.confirm(`„${katalog.find((b) => b.id === v.bier_id)?.name || 'Dieses Bier'}" von dieser Börse entfernen?`)) return;
    const { error } = await supabaseDb.delete('bier_verkostungen', v.id);
    if (error) toast.error('Konnte nicht entfernt werden.');
    else { toast.success('Entfernt.'); onAendern(); }
  };

  return (
    <div className="modern-card overflow-hidden">
      {/* Kopf: KEIN einzelner grosser Knopf mehr.
          Vorher war die ganze Kopfzeile ein <button>. Ein zweiter Knopf darin
          waere ungueltiges HTML (verschachtelte Buttons) — und genau den
          braucht es hier: das Eintragen eines Biers lag nur ganz unten im
          aufgeklappten Bereich, also hinter dem Aufklappen UND dem Scrollen
          an allen Bieren vorbei. Auf einem langen Abend ist das der weiteste
          Weg zur haeufigsten Handlung. */}
      <div className="w-full">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-system-yellow/12 text-system-yellow flex items-center justify-center flex-shrink-0">
            <Icon name="beer" size={20} strokeWidth={2} />
          </div>
          <button onClick={onToggle} className="min-w-0 flex-1 text-left">
            <div className="text-callout font-semibold text-text-primary truncate">{boerse.name}</div>
            <div className="text-caption1 text-text-secondary truncate">
              {datum(boerse.datum)}{boerse.ort ? ` · ${boerse.ort}` : ''}
            </div>
          </button>
          {/* Das Plus steht auch bei ZUGEKLAPPTER Karte da: dann traegt man
              ein Bier ein, ohne den Abend erst aufklappen zu muessen. */}
          <button onClick={onNeuesBier}
                  className="btn-compact w-11 h-11 rounded-xl bg-system-yellow/12 text-system-yellow flex items-center justify-center flex-shrink-0"
                  aria-label={`Bier bei ${boerse.name} eintragen`} title="Bier eintragen">
            <Icon name="plus" size={18} strokeWidth={2.8} />
          </button>
          <button onClick={onToggle} className="btn-compact w-7 h-11 flex items-center justify-center flex-shrink-0 text-text-tertiary"
                  aria-label={offen ? 'Zuklappen' : 'Aufklappen'} aria-expanded={offen}>
            <Icon name={offen ? 'chevronUp' : 'chevronDown'} size={18} strokeWidth={2.4} />
          </button>
        </div>

        <button onClick={onToggle} className="grid grid-cols-4 gap-2 mt-3 w-full"
                aria-label={offen ? 'Zuklappen' : 'Aufklappen'}>
          {[
            ['Biere', stat.biere],
            ['Gläser', stat.glaeser],
            ['Liter', stat.liter.toLocaleString('de-DE', { maximumFractionDigits: 1 })],
            ['Ausgaben', euro(stat.ausgaben)],
          ].map(([label, wert]) => (
            <div key={label} className="text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary truncate">{wert}</div>
              <div className="text-caption2 text-text-tertiary">{label}</div>
            </div>
          ))}
        </button>
      </div>

      {offen && (
        <div className="mt-3 space-y-3 border-t border-border-light pt-3">
          {boerse.notiz && (
            <p className="text-caption1 text-text-secondary italic">{boerse.notiz}</p>
          )}

          {/* Pro Person: getrunken, ausgegeben, wie streng bewertet */}
          <div className="grid grid-cols-2 gap-2">
            {PERSONEN.map((p) => {
              const s = stat.proPerson[p.team];
              return (
                <div key={p.key} className="panel-gray rounded-xl p-3">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <TeamLogo team={p.key} size="xs" />
                    <span className={`text-footnote font-semibold truncate ${p.farbe}`}>{p.name}</span>
                  </div>
                  <div className="space-y-0.5 text-caption1">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Gläser</span>
                      <span className="num-tabular text-text-primary">{s.glaeser}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Liter</span>
                      <span className="num-tabular text-text-primary">
                        {(s.ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Ausgaben</span>
                      <span className="num-tabular text-text-primary">{euro(s.ausgaben)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Ø Note</span>
                      <span className="num-tabular text-text-primary">
                        {note(s.schnitt)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {stat.standardglaeser > 0 && (
            <p className="text-caption2 text-text-tertiary">
              Zusammen rund {stat.standardglaeser.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Standardgläser
              reiner Alkohol ({(stat.alkoholMl / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 })} cl).
            </p>
          )}

          {/* Wer hat bezahlt — erst sinnvoll, sobald an einer Runde ein Zahler steht */}
          {kasse.zugeordnet > 0 && (
            <div className="panel-gray rounded-xl p-3">
              <div className="text-footnote font-semibold text-text-muted mb-2">Rechnung</div>
              {/* Kleine Tabelle statt drei Angaben je Zeile: Name, Betrag und
                  zweiter Betrag passten auf 375px nicht nebeneinander, der
                  erste Betrag wurde abgeschnitten. */}
              <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-caption1">
                <span />
                <span className="text-caption2 text-text-tertiary text-right">gezahlt</span>
                <span className="text-caption2 text-text-tertiary text-right">vertrunken</span>
                {PERSONEN.map((p) => (
                  <Fragment key={p.key}>
                    <span className={`font-semibold truncate ${p.farbe}`}>{p.name}</span>
                    <span className="num-tabular text-text-secondary text-right">
                      {euro(kasse[p.team].bezahlt)}
                    </span>
                    <span className="num-tabular text-text-primary text-right">
                      {euro(kasse[p.team].getrunken)}
                    </span>
                  </Fragment>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-border-light text-caption1">
                {Math.abs(kasse.ausgleich) < 0.01 ? (
                  <span className="text-system-green font-semibold">Ausgeglichen — keiner schuldet dem anderen etwas.</span>
                ) : (
                  <span className="text-text-primary">
                    <span className={kasse.ausgleich > 0 ? 'text-system-red font-semibold' : 'text-system-blue font-semibold'}>
                      {kasse.ausgleich > 0 ? 'Philip' : 'Alexander'}
                    </span>
                    {' schuldet '}
                    {kasse.ausgleich > 0 ? 'Alexander' : 'Philip'}
                    {' '}
                    <span className="num-tabular font-bold">{euro(Math.abs(kasse.ausgleich))}</span>.
                  </span>
                )}
              </div>
              {kasse.offeneRunden > 0 && (
                <p className="text-caption2 text-text-tertiary mt-1.5">
                  {kasse.offeneRunden === 1 ? 'Bei einem Bier' : `Bei ${kasse.offeneRunden} Bieren`} steht kein Zahler
                  ({euro(kasse.offen)}) — nicht mitgerechnet.
                </p>
              )}
            </div>
          )}

          <TrinkVerlauf verkostungen={verkostungen} katalog={katalog} />

          {/* EINE Liste statt zweier.
              Vorher standen dieselben Biere zweimal da: als "Bestenliste"
              mit Brauerei und Preis, und darunter als "Alle Biere" mit
              Glaesern und Zahler. Wer wissen wollte, was ein Bier gekostet
              hat UND wer es bezahlt hat, musste zwischen zwei Listen
              springen und beide Male denselben Namen suchen. */}
          {verkostungen.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-footnote font-semibold text-text-muted">
                  {verkostungen.length} {verkostungen.length === 1 ? 'Bier' : 'Biere'}
                </span>
                {/* Die Reihenfolge war vorher fest: die eine Liste nach Note,
                    die andere nach Eingabe. Jetzt entscheidet man es. */}
                {verkostungen.length > 1 && (
                  <div className="flex gap-1 p-0.5 bg-bg-tertiary rounded-lg">
                    {[['note', 'Nach Note'], ['reihe', 'Der Reihe nach']].map(([id, label]) => (
                      <button key={id} type="button" onClick={() => setBierSort(id)}
                              aria-pressed={bierSort === id}
                              className={`px-2 py-1 rounded-md text-caption2 font-semibold transition-colors ${
                                bierSort === id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {sortierteBiere.map((v, i) => {
                  const bier = v.bier;
                  const zahler = ZAHLER.find((z) => z.id === v.bezahlt_von);
                  const glaeser = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
                  // Was die Runde gekostet hat, nicht was ein Glas kostet —
                  // das ist die Zahl, um die es beim Zahler geht.
                  const rundenSumme = v.preis != null ? Number(v.preis) * glaeser : null;
                  return (
                    <Wischzeile key={v.id} className="rounded-xl"
                                links={{ text: 'Entfernen', icon: 'trash', tun: () => loeschen(v) }}
                                rechts={{ text: 'Bearbeiten', icon: 'edit', tun: () => onBearbeiten(v) }}>
                    <div className="panel-gray rounded-xl p-2.5">
                      <div className="flex items-start gap-2.5">
                        {/* Platzziffer nur farbig, wenn nach Note sortiert
                            ist. In Eingabereihenfolge waere eine gelbe "1"
                            der erste Eintrag und nicht der beste. */}
                        <span className={`w-5 text-center text-sm font-bold flex-shrink-0 mt-0.5 num-tabular ${
                          bierSort !== 'note' ? 'text-text-tertiary'
                          : i === 0 ? 'text-system-yellow' : i === 1 ? 'text-text-secondary'
                          : i === 2 ? 'text-system-orange' : 'text-text-tertiary'}`}>
                          {i + 1}
                        </span>

                        <button type="button" onClick={() => bier && onBier(bier)} disabled={!bier}
                                className="min-w-0 flex-1 text-left disabled:cursor-default">
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm text-text-primary truncate">{bier?.name || '—'}</span>
                            <span className="ml-auto num-tabular text-sm font-bold text-text-primary flex-shrink-0">
                              {note(v.note)}
                            </span>
                          </div>
                          <div className="text-caption2 text-text-tertiary truncate">
                            {[bier?.brauerei, bier?.art,
                              bier?.alkohol ? prozent(bier.alkohol) : null,
                              v.groesse_ml ? `${v.groesse_ml} ml` : null,
                              v.preis != null ? `${euro(v.preis)} je Glas` : null]
                              .filter(Boolean).join(' · ') || 'keine Angaben'}
                          </div>
                          <div className="mt-1"><Kruege note={v.note} /></div>
                        </button>

                        <div className="flex flex-col gap-1 flex-shrink-0">
                          <button onClick={() => onBearbeiten(v)}
                                  className="w-8 h-8 rounded-lg bg-bg-tertiary text-text-secondary flex items-center justify-center"
                                  aria-label={`${bier?.name || 'Eintrag'} bearbeiten`}>
                            <Icon name="edit" size={15} strokeWidth={2.2} />
                          </button>
                          <button onClick={() => loeschen(v)}
                                  className="w-8 h-8 rounded-lg bg-system-red/10 text-system-red flex items-center justify-center"
                                  aria-label={`${bier?.name || 'Eintrag'} entfernen`}>
                            <Icon name="trash" size={15} strokeWidth={2.2} />
                          </button>
                        </div>
                      </div>

                      {/* Wer hat wie viel getrunken, und wer hat bezahlt —
                          in EINER Zeile unter dem Bier statt in einer
                          zweiten Liste weiter unten. */}
                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5 pl-7">
                        {PERSONEN.map((p) => {
                          const anzahl = (p.key === 'aek' ? v.anzahl_aek : v.anzahl_real) || 0;
                          const eigene = p.key === 'aek' ? v.note_aek : v.note_real;
                          // Wer nichts getrunken und nichts bewertet hat,
                          // bekommt kein Chip — ein "0x" ist keine Angabe.
                          if (!anzahl && eigene == null) return null;
                          return (
                            <span key={p.key}
                                  className={`chip chip-sm ${p.key === 'aek' ? 'chip-blue' : 'chip-red'}`}>
                              {p.name} {anzahl}×{eigene != null ? ` · ${note(eigene)}` : ''}
                            </span>
                          );
                        })}

                        {/* Der Zahler mit dem Betrag der Runde. Vorher stand
                            hier nur "zahlt Philip" — die Zahl, um die es
                            geht, musste man sich selbst ausrechnen. */}
                        {zahler ? (
                          <span className={`chip chip-sm chip-gray ml-auto ${zahler.farbe}`}>
                            {zahler.id === 'geteilt' ? 'geteilt' : `${zahler.label} zahlt`}
                            {rundenSumme != null ? ` ${euro(rundenSumme)}` : ''}
                          </span>
                        ) : (
                          // "Kein Zahler" heisst: faellt aus der Rechnung
                          // raus. Das gehoert ans Bier, nicht nur in die
                          // Fussnote unter der Rechnung.
                          <span className="chip chip-sm chip-gray ml-auto">
                            kein Zahler{rundenSumme != null ? ` · ${euro(rundenSumme)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    </Wischzeile>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={onNeuesBier} className="btn-secondary flex-1">
              <Icon name="plus" size={16} strokeWidth={2.6} className="mr-1.5" />
              Bier eintragen
            </button>
            {/* Ändern und Löschen liegen bewusst hier unten im aufgeklappten
                Bereich — nicht neben dem Kopf, wo man beim Auf- und Zuklappen
                danebentippen kann. */}
            {/* Zwei Wege statt einem: Text zum Nachlesen, Bild zum
                Verschicken. Vorher gab es nur den Text, und der landet im
                Chat als Wand aus Zeilen. */}
            <button onClick={() => setBildOffen(true)}
                    className="w-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                    aria-label="Abend als Bild" title="Abend als Bild">
              <Icon name="eye" size={16} strokeWidth={2.2} />
            </button>
            <button onClick={teilen}
                    className="w-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                    aria-label="Abend als Text teilen" title="Abend als Text teilen">
              <Icon name="share" size={16} strokeWidth={2.2} />
            </button>
            <button onClick={onBoerseBearbeiten}
                    className="w-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                    aria-label="Bierbörse ändern" title="Bierbörse ändern">
              <Icon name="edit" size={16} strokeWidth={2.2} />
            </button>
            <button onClick={boerseLoeschen}
                    className="w-11 rounded-xl bg-system-red/10 text-system-red flex items-center justify-center flex-shrink-0"
                    aria-label="Bierbörse löschen" title="Bierbörse löschen">
              <Icon name="trash" size={16} strokeWidth={2.2} />
            </button>
          </div>

          {bildOffen && (
            <AbendBild boerse={boerse} verkostungen={verkostungen} katalog={katalog}
                       onSchliessen={() => setBildOffen(false)} />
          )}
        </div>
      )}
    </div>
  );
}
