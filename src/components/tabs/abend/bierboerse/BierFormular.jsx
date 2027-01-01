import { Suspense, lazy, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { merkeBarcode, sucheBarcode } from '../../../../utils/barcode';
import {
  BIERARTEN, HERKUNFT, PERSONEN, ZAHLER, eigeneWerte, findeOderLegeBierAn,
  noteAusKategorien, notenVon,
} from '../../../../utils/bierboerse';
import { supabaseDb } from '../../../../utils/supabase';
import { alsText, zahl } from '../../../../utils/zahlen';
import Icon from '../../../icons/Icon';
import TeamLogo from '../../../TeamLogo';
import ZahlFeld from '../../../ZahlFeld';
import { meldeEingetragen } from '../../../rueckgaengig';
import { AuswahlMitNeu, Modal } from './Bausteine';
import { BewertungsBlock } from './Bewertung';
import { euro } from './formate';

// NACHLADEN, NICHT MITLIEFERN.
// Die Scanner-Bibliothek ist groesser als der Rest der Bierboerse zusammen.
// Fest importiert laedt sie jeder beim Start herunter — auch wer nie scannt
// und auch, wenn er nur die Bilanz ansehen will. So kommt sie erst beim
// Antippen des Knopfes.
const BarcodeScanner = lazy(() => import('../BarcodeScanner'));

/** Bier zu einer Börse eintragen oder ändern. */
export function BierFormular({ boerse, verkostung, katalog, verkostungen, einstellungen, onSchliessen, onFertig }) {
  const vorhandenes = verkostung ? katalog.find((b) => b.id === verkostung.bier_id) : null;
  const [name, setName] = useState(vorhandenes?.name || '');
  const [brauerei, setBrauerei] = useState(vorhandenes?.brauerei || '');
  // Das Land stand in der Tabelle und wurde in der Bierkarte sogar angezeigt —
  // nur gefragt hat nie jemand danach. Die Spalte war damit tot.
  const [land, setLand] = useState(vorhandenes?.land || '');
  // Was schon im Katalog steht, plus die mitgelieferten Sorten. Alphabetisch,
  // damit man beim Tippen weiss, wo man landet.
  const bekannteLaender = useMemo(
    () => [...new Set([...HERKUNFT, ...eigeneWerte('land'), ...(katalog || []).map((b) => b.land).filter(Boolean)])]
      .sort((a, b) => String(a).localeCompare(String(b), 'de')),
    [katalog]);
  const bekannteBrauereien = useMemo(
    () => [...new Set([...eigeneWerte('brauerei'), ...(katalog || []).map((b) => b.brauerei).filter(Boolean)])]
      .sort((a, b) => String(a).localeCompare(String(b), 'de')),
    [katalog]);
  const bekannteArten = useMemo(
    () => [...new Set([...BIERARTEN, ...eigeneWerte('art'), ...(katalog || []).map((b) => b.art).filter(Boolean)])]
      .sort((a, b) => String(a).localeCompare(String(b), 'de')),
    [katalog]);
  const [art, setArt] = useState(vorhandenes?.art || '');
  const [alkohol, setAlkohol] = useState(alsText(vorhandenes?.alkohol));
  const [preis, setPreis] = useState(alsText(verkostung?.preis));
  const [ml, setMl] = useState(alsText(verkostung?.groesse_ml));
  const [anzahlAek, setAnzahlAek] = useState(verkostung?.anzahl_aek ?? 0);
  const [anzahlReal, setAnzahlReal] = useState(verkostung?.anzahl_real ?? 0);
  const [notenAek, setNotenAek] = useState(() => notenVon(verkostung, 'aek'));
  const [notenReal, setNotenReal] = useState(() => notenVon(verkostung, 'real'));
  const [gesamtAek, setGesamtAek] = useState(verkostung?.note_aek ?? null);
  const [gesamtReal, setGesamtReal] = useState(verkostung?.note_real ?? null);
  const [notiz, setNotiz] = useState(verkostung?.notiz || '');
  const [zahler, setZahler] = useState(verkostung?.bezahlt_von ?? null);
  // Drei Zustaende, nicht zwei: null heisst "nicht beantwortet". Ein nicht
  // gesetzter Daumen ist kein Daumen nach unten.
  const [wiederAek, setWiederAek] = useState(verkostung?.wieder_aek ?? null);
  const [wiederReal, setWiederReal] = useState(verkostung?.wieder_real ?? null);
  const [speichert, setSpeichert] = useState(false);
  const [scannt, setScannt] = useState(false);
  const [gescannt, setGescannt] = useState(null);   // { ean, quelle } fuers Merken
  const [scanHinweis, setScanHinweis] = useState(null);

  // Der Modus kommt aus den Einstellungen, lässt sich hier aber je Bier
  // umschalten: auf einer langen Börse tippt man schnell durch und macht
  // beim einen besonderen Bier eine Ausnahme.
  // Ein Eintrag, der bereits Kategorienoten hat, öffnet ausführlich — sonst
  // sähe man seine Bewertung nicht.
  const [modus, setModus] = useState(() =>
    Object.keys(notenVon(verkostung, 'aek')).length ||
    Object.keys(notenVon(verkostung, 'real')).length
      ? 'ausfuehrlich' : einstellungen.modus);

  const summe = (zahl(preis) || 0) * ((Number(anzahlAek) || 0) + (Number(anzahlReal) || 0));

  // Vorschläge aus dem Katalog, damit dasselbe Bier nicht zweimal entsteht.
  const vorschlaege = useMemo(() => {
    const s = name.trim().toLowerCase();
    // Ab dem ERSTEN Buchstaben. Zwei waren fuer "Ale" oder "IPA" eine Huerde,
    // die nichts einspart.
    if (!s || vorhandenes) return [];
    // Ist eine Brauerei gewaehlt, nur deren Biere: bei vielen Eintraegen ist
    // "Brauerei zuerst" der schnellere Weg als tippen — und wer Augustiner
    // gewaehlt hat, meint kein Rothaus.
    const b = brauerei.trim().toLowerCase();
    return katalog
      .filter((x) => x.name.toLowerCase().includes(s))
      .filter((x) => !b || String(x.brauerei || '').toLowerCase() === b)
      .slice(0, 5);
  }, [name, katalog, vorhandenes, brauerei]);

  /**
   * Die zuletzt getrunkenen Biere — ohne einen Buchstaben zu tippen.
   *
   * An einem Abend trinkt man oft dasselbe nochmal, und die Vorschlaege
   * erscheinen erst beim Tippen. Neueste zuerst, jedes Bier nur einmal, und
   * was in DIESER Boerse schon steht, faellt raus: es waere ein Vorschlag,
   * der beim Speichern an der Eindeutigkeit scheitert (boerse_id + bier_id).
   */
  const zuletzt = useMemo(() => {
    if (vorhandenes) return [];
    const schonDrin = new Set(
      (verkostungen || []).filter((v) => v.boerse_id === boerse?.id).map((v) => v.bier_id));
    const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
    const raus = [], gesehen = new Set();
    for (const v of [...(verkostungen || [])].sort((a, b) => (b.id || 0) - (a.id || 0))) {
      if (schonDrin.has(v.bier_id) || gesehen.has(v.bier_id)) continue;
      const b = bierVon.get(v.bier_id);
      if (!b) continue;
      gesehen.add(v.bier_id);
      raus.push(b);
      if (raus.length >= 5) break;
    }
    return raus;
  }, [verkostungen, katalog, boerse?.id, vorhandenes]);

  const uebernehmen = (b) => {
    setName(b.name); setBrauerei(b.brauerei || ''); setArt(b.art || ''); setLand(b.land || '');
    setAlkohol(alsText(b.alkohol));
    // Preis und Größe von der letzten Verkostung desselben Biers. Meist ist es
    // dieselbe Kneipe und dieselbe Flasche — und wenn nicht, steht die Zahl
    // wenigstens schon im Feld und muss nur geändert werden.
    const letzte = (verkostungen || [])
      .filter((v) => v.bier_id === b.id && (v.preis != null || v.groesse_ml != null))
      .sort((x, y) => (y.id || 0) - (x.id || 0))[0];
    if (letzte) {
      if (!zahl(preis) && letzte.preis != null) setPreis(alsText(letzte.preis));
      if (!zahl(ml) && letzte.groesse_ml != null) setMl(alsText(letzte.groesse_ml));
    }
  };

  // Gängige Glasgrößen. Auf dem Handy, spät am Abend, ist ein Tap auf "0,5"
  // etwas anderes als drei Ziffern über die Zahlentastatur.
  const GROESSEN = [200, 300, 330, 400, 500];

  /**
   * Ein gescannter Strichcode.
   *
   * NUR LEERE FELDER FUELLEN. Wer schon getippt hat, hat sich etwas dabei
   * gedacht; eine fremde Datenbank darf das nicht ueberschreiben. Beim Namen
   * ist das besonders wichtig — "Augustiner Lagerbier Hell" aus dem Katalog
   * des Herstellers ist nicht unbedingt der Name, unter dem ihr es fuehrt.
   */
  const barcodeUebernehmen = async (ean) => {
    setScannt(false);
    const { quelle, treffer, bier, fehler } = await sucheBarcode(ean, katalog);

    if (!treffer) {
      setGescannt({ ean, quelle });
      setScanHinweis(fehler
        ? 'Kein Netz — der Code ist gemerkt und wird beim Speichern am Bier hinterlegt.'
        : 'Zu diesem Strichcode ist nichts hinterlegt. Trag das Bier ein — der Code wird '
          + 'dabei gemerkt und ist beim naechsten Mal sofort da.');
      return;
    }

    let uebernommen = 0;
    if (!name.trim() && bier.name) { setName(bier.name); uebernommen++; }
    if (!brauerei.trim() && bier.brauerei) { setBrauerei(bier.brauerei); uebernommen++; }
    if (!art.trim() && bier.art) { setArt(bier.art); uebernommen++; }
    if (!land.trim() && bier.land) { setLand(bier.land); uebernommen++; }
    if (!zahl(alkohol) && bier.alkohol != null) { setAlkohol(alsText(bier.alkohol)); uebernommen++; }
    if (!zahl(ml) && bier.ml != null) { setMl(alsText(bier.ml)); uebernommen++; }

    setGescannt({ ean, quelle });
    setScanHinweis(
      quelle === 'katalog'
        ? `Aus eurem Katalog uebernommen${uebernommen ? '' : ' — alle Felder waren schon gefuellt'}.`
        : uebernommen
          ? `${uebernommen} ${uebernommen === 1 ? 'Angabe' : 'Angaben'} aus Open Food Facts `
            + 'uebernommen. Bitte pruefen — Sorte und Land stehen dort nicht verlaesslich drin.'
          : 'Gefunden, aber alle Felder waren schon gefuellt. Nichts geaendert.');
  };

  const speichern = async (e) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Das Bier braucht einen Namen.'); return; }
    if (anzahlAek + anzahlReal === 0) { toast.error('Mindestens ein Glas eintragen.'); return; }
    // Das Textfeld hat kein min/max mehr, die Grenzen müssen also hierher.
    // Absichtlich grosszuegig: das soll Vertipper abfangen, nicht bevormunden.
    const a = zahl(alkohol);
    if (a != null && (a < 0 || a > 80)) { toast.error('Alkohol zwischen 0 und 80 % angeben.'); return; }
    const g = zahl(ml);
    if (g != null && (g < 1 || g > 5000)) { toast.error('Größe zwischen 1 und 5000 ml angeben.'); return; }
    const p = zahl(preis);
    if (p != null && (p < 0 || p > 1000)) { toast.error('Preis zwischen 0 und 1000 € angeben.'); return; }
    setSpeichert(true);
    try {
      // bierId beim Bearbeiten mitgeben: sonst wird die Aenderung an Sorte,
      // Land oder Alkohol still verworfen, und eine geaenderte Brauerei legt
      // ein zweites Bier gleichen Namens an.
      const bier = await findeOderLegeBierAn({
        name, brauerei, art, alkohol: a, land, bierId: verkostung?.bier_id ?? null });
      // Den gescannten Code am Bier hinterlegen, damit der naechste Scan
      // derselben Flasche im eigenen Katalog landet. Scheitert still, wenn
      // db/30 fehlt — daran soll das Eintragen nicht haengen.
      if (gescannt?.ean) await merkeBarcode(bier.id, gescannt.ean);
      const daten = {
        boerse_id: boerse.id,
        bier_id: bier.id,
        preis: p,
        groesse_ml: g,
        anzahl_aek: Number(anzahlAek) || 0,
        anzahl_real: Number(anzahlReal) || 0,
        // Die Gesamtnote ist in beiden Modi dieselbe Zahl — nur ihre Herkunft
        // unterscheidet sich. Im ausfuehrlichen Modus ohne eine einzige
        // vergebene Kategorie bleibt die bisherige stehen, sonst verloere ein
        // Eintrag seine Bewertung, nur weil jemand den Preis korrigiert.
        //
        // Im einfachen Modus werden die Kategorienoten GELEERT. Ohne das
        // entstand eine Zeile mit zwei widersprechenden Bewertungen: die
        // getippte Gesamtnote und die alten Kategorien. Beim naechsten
        // Oeffnen gewann die Kategorie-Seite (der Modus richtet sich danach,
        // ob Kategorien vorhanden sind), die getippte Note war unsichtbar —
        // und das naechste Speichern hat sie still ueberschrieben.
        // Nachgestellt: Augustiner im einfachen Modus auf 5 gesetzt, die
        // Liste zeigte 5, das Formular beim Wiederoeffnen 8,0.
        note_aek: modus === 'ausfuehrlich' ? (noteAusKategorien(notenAek) ?? gesamtAek) : gesamtAek,
        note_real: modus === 'ausfuehrlich' ? (noteAusKategorien(notenReal) ?? gesamtReal) : gesamtReal,
        noten_aek: modus === 'ausfuehrlich' ? notenAek : {},
        noten_real: modus === 'ausfuehrlich' ? notenReal : {},
        notiz: notiz.trim() || null,
        bezahlt_von: zahler,
        wieder_aek: wiederAek,
        wieder_real: wiederReal,
      };
      const { data, error } = verkostung
        ? await supabaseDb.update('bier_verkostungen', daten, verkostung.id)
        : await supabaseDb.insert('bier_verkostungen', daten);
      if (error) throw error;
      if (verkostung) toast.success('Geändert.');
      else {
        meldeEingetragen(`${bier.name || name.trim()} eingetragen`, async () => {
          const weg = await supabaseDb.delete('bier_verkostungen', data.id);
          if (weg.error) throw weg.error;
          window.dispatchEvent(new CustomEvent('fusta-refresh'));
        });
      }
      onFertig();
    } catch (err) {
      // Der eindeutige Schluessel (boerse_id, bier_id) schlaegt zu, wenn das
      // Bier auf dieser Boerse schon steht — dann gehoert die Anzahl erhoeht.
      const doppelt = String(err?.message || '').includes('bier_verkostungen_key');
      toast.error(doppelt
        ? 'Dieses Bier steht auf der Börse schon — bearbeite den Eintrag und erhöhe die Anzahl.'
        : 'Konnte nicht gespeichert werden.');
    } finally {
      setSpeichert(false);
    }
  };

  return (
    <Modal titel={verkostung ? 'Bier ändern' : 'Bier eintragen'} onSchliessen={onSchliessen}>
      <form onSubmit={speichern} className="space-y-3">
        {/* Zuletzt getrunken — ein Tipp statt tippen.
            Steht ueber dem Namensfeld, weil es der schnellere Weg ist: wer
            hier faendig wird, muss das Feld gar nicht erst anfassen. */}
        {zuletzt.length > 0 && (
          <div>
            <div className="text-caption2 text-text-tertiary mb-1.5">Zuletzt getrunken</div>
            <div className="flex flex-wrap gap-1.5">
              {zuletzt.map((b) => (
                <button key={b.id} type="button" onClick={() => uebernehmen(b)}
                        className="chip chip-sm chip-gray max-w-full truncate">
                  {b.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="block">
          <span className="text-footnote text-text-secondary">Bier *</span>
          <div className="flex gap-2 mt-1">
            <input value={name} onChange={(e) => setName(e.target.value)} className="form-input flex-1 min-w-0"
                   placeholder="z. B. Augustiner Helles" autoFocus />
            {/* Scannen nur beim NEUEN Eintrag. Beim Bearbeiten steht das Bier
                schon fest, und ein Scan koennte nur Verwirrung stiften. */}
            {!vorhandenes && (
              <button type="button" onClick={() => { setScanHinweis(null); setScannt(true); }}
                      className="w-11 rounded-xl bg-bg-tertiary text-text-secondary flex items-center justify-center flex-shrink-0"
                      aria-label="Strichcode scannen" title="Strichcode scannen">
                <Icon name="grid" size={17} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </label>
        {scanHinweis && (
          <p className="text-caption2 text-text-secondary -mt-1 panel-gray rounded-lg p-2">
            {scanHinweis}
          </p>
        )}
        {scannt && (
          // Kein sichtbarer Ladezustand: der Scanner legt sich ohnehin als
          // schwarze Flaeche ueber alles, und ein Platzhalter davor waere ein
          // Aufblitzen ohne Nutzen.
          <Suspense fallback={null}>
            <BarcodeScanner onCode={barcodeUebernehmen} onSchliessen={() => setScannt(false)} />
          </Suspense>
        )}
        {vorschlaege.length > 0 && (
          <div className="flex flex-wrap gap-1.5 -mt-1">
            {vorschlaege.map((b) => (
              <button key={b.id} type="button" onClick={() => uebernehmen(b)}
                      className="chip-gray text-caption2">
                {b.name}{b.brauerei ? ` · ${b.brauerei}` : ''}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {/* Brauerei und Sorte als AUSWAHL, die sich selbst erweitert.
              Die Liste kommt aus dem Katalog: was einmal eingetragen wurde,
              steht beim naechsten Mal zur Auswahl. Deshalb braucht es keine
              zweite Tabelle und keine Pflege — und keine drei Schreibweisen
              derselben Brauerei, weil man sie ab dem zweiten Mal auswaehlt
              statt sie erneut zu tippen. */}
          <AuswahlMitNeu
            label="Brauerei"
            wert={brauerei}
            onChange={setBrauerei}
            vorhandene={bekannteBrauereien}
            platzhalter="z. B. Augustiner"
          />
          <AuswahlMitNeu
            label="Sorte"
            wert={art}
            onChange={setArt}
            vorhandene={bekannteArten}
            platzhalter="z. B. Kellerbier"
          />
          <AuswahlMitNeu
            label="Land"
            wert={land}
            onChange={setLand}
            vorhandene={bekannteLaender}
            platzhalter="z. B. Belgien"
          />
          <label className="block">
            <span className="text-footnote text-text-secondary">Alkohol %</span>
            <ZahlFeld wert={alkohol} onChange={setAlkohol}
                      className="form-input w-full mt-1" placeholder="5,2" />
          </label>
          <label className="block">
            <span className="text-footnote text-text-secondary">Größe ml</span>
            <ZahlFeld wert={ml} onChange={setMl} ganzzahl
                      className="form-input w-full mt-1" placeholder="500" />
          </label>
          <div className="col-span-2 flex flex-wrap gap-1.5 -mt-1">
            {GROESSEN.map((g) => (
              <button key={g} type="button"
                      onClick={() => setMl(String(ml) === String(g) ? '' : String(g))}
                      className={`px-2.5 py-1 rounded-lg text-caption2 font-semibold transition-colors num-tabular ${
                        String(ml) === String(g)
                          ? 'bg-bg-elevated ring-2 ring-current text-system-yellow'
                          : 'bg-bg-tertiary text-text-secondary'}`}>
                {(g / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1 })} l
              </button>
            ))}
          </div>
          <label className="block col-span-2">
            <span className="text-footnote text-text-secondary">Preis je Glas €</span>
            <ZahlFeld wert={preis} onChange={setPreis}
                      className="form-input w-full mt-1" placeholder="4,50" />
          </label>
          {zahl(preis) > 0 && zahl(ml) > 0 && (
            <p className="col-span-2 -mt-1 text-caption2 text-text-tertiary num-tabular">
              Literpreis: {euro((zahl(preis) / zahl(ml)) * 1000)}
            </p>
          )}
        </div>

        {/* Modus je Bier. Steht bewusst über den Personen und nicht in den
            Einstellungen allein: die Entscheidung "schnell oder genau" faellt
            beim einzelnen Bier, nicht einmal für immer. */}
        <div className="flex items-center gap-2">
          <span className="text-footnote text-text-secondary flex-shrink-0">Bewertung</span>
          <div className="ml-auto flex gap-1 p-0.5 bg-bg-tertiary rounded-lg">
            {[['einfach', 'Einfach'], ['ausfuehrlich', 'Ausführlich']].map(([id, label]) => (
              <button key={id} type="button" onClick={() => setModus(id)}
                      className={`px-2.5 py-1 rounded-md text-caption2 font-semibold transition-colors ${
                        modus === id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {/* Ehrlich ansagen, was der Wechsel kostet — er verwirft beim
            Speichern die Kategorienoten. Ohne den Hinweis waere das eine
            stille Loeschung. */}
        {modus === 'einfach'
          && (Object.keys(notenAek).length > 0 || Object.keys(notenReal).length > 0) && (
          <p className="-mt-1 text-caption2 text-system-orange">
            Beim Speichern werden die bisherigen Kategorie-Noten dieses Biers verworfen.
          </p>
        )}

        {/* Anzahl und Bewertung getrennt je Person */}
        {PERSONEN.map((p) => {
          const anzahl = p.key === 'aek' ? anzahlAek : anzahlReal;
          const setAnzahl = p.key === 'aek' ? setAnzahlAek : setAnzahlReal;
          const noten = p.key === 'aek' ? notenAek : notenReal;
          const setNoten = p.key === 'aek' ? setNotenAek : setNotenReal;
          const gesamt = p.key === 'aek' ? gesamtAek : gesamtReal;
          const setGesamt = p.key === 'aek' ? setGesamtAek : setGesamtReal;
          // Beim Wechsel nach "einfach" soll die Auswahl auf der bisherigen
          // Note stehen. Eine gemittelte 7,7 trifft aber keinen der elf
          // Knoepfe — dann lieber die naechstliegende ganze Zahl markieren
          // als gar keine.
          const gerundet = gesamt == null ? null : Math.round(Number(gesamt));

          // WER BEWERTET, HAT GETRUNKEN.
          // Der Zaehler stand bei 0, und ohne mindestens ein Glas verweigert
          // das Formular das Speichern — mit einer Fehlermeldung, die erst
          // nach dem Absenden kommt. Die Note sagt aber laengst aus, dass die
          // Person das Bier im Glas hatte. Also zaehlt die erste Bewertung
          // still auf 1 hoch.
          //
          // Nur von 0 aus: wer schon zwei Glaeser eingetragen hat, soll sie
          // durch eine spaetere Bewertung nicht wieder verlieren. Und nur beim
          // SETZEN einer Note — wer seine Bewertung zuruecknimmt, hat das Bier
          // trotzdem getrunken.
          const zaehleErstesGlas = () => setAnzahl((n) => (n === 0 ? 1 : n));
          const gesamtGesetzt = (wert) => {
            setGesamt(wert);
            if (wert != null) zaehleErstesGlas();
          };
          const notenGesetzt = (wert) => {
            setNoten(wert);
            zaehleErstesGlas();
          };
          return (
            <div key={p.key} className="panel-gray rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <TeamLogo team={p.key} size="xs" />
                <span className={`text-footnote font-semibold ${p.farbe}`}>{p.name}</span>
                <div className="ml-auto flex items-center gap-1.5">
                  {/* Funktional hochzaehlen: zwei schnelle Taps landen sonst
                      im selben React-Batch und lesen beide denselben alten
                      Wert — aus zweimal Plus wird dann eins. */}
                  <button type="button" onClick={() => setAnzahl((n) => Math.max(0, n - 1))}
                          className="w-8 h-8 rounded-lg bg-bg-tertiary text-text-primary font-bold"
                          aria-label="Weniger">−</button>
                  <span className="w-8 text-center num-tabular font-bold text-text-primary">{anzahl}</span>
                  <button type="button" onClick={() => setAnzahl((n) => n + 1)}
                          className="w-8 h-8 rounded-lg bg-bg-tertiary text-text-primary font-bold"
                          aria-label="Mehr">+</button>
                </div>
              </div>
              <BewertungsBlock
                modus={modus}
                kategorien={einstellungen.kategorien}
                noten={noten} onNoten={notenGesetzt}
                gesamt={gesamt} auswahl={gerundet} onGesamt={gesamtGesetzt}
                farbe={p.farbe}
              />
            </div>
          );
        })}

        <label className="block">
          <span className="text-footnote text-text-secondary">Notiz</span>
          <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={2}
                    className="form-input w-full mt-1 resize-none"
                    placeholder="z. B. „viel zu warm ausgeschenkt“" />
        </label>

        {/* Wer die Runde bezahlt hat. Bleibt bewusst freiwillig — ein Abend
            ohne Zahler ist immer noch ein erfasster Abend, nur eben einer
            ohne Rechnung. */}
        <div className="panel-gray rounded-xl p-3">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-footnote font-semibold text-text-secondary">Wer zahlt?</span>
            {summe > 0 && (
              <span className="ml-auto text-caption2 text-text-tertiary num-tabular">
                Runde: {euro(summe)}
              </span>
            )}
          </div>
          <div className="flex gap-1.5">
            {ZAHLER.map((z) => (
              <button key={z.id} type="button"
                      onClick={() => setZahler(zahler === z.id ? null : z.id)}
                      className={`flex-1 py-2 rounded-lg text-caption1 font-semibold transition-colors ${
                        zahler === z.id
                          ? `bg-bg-elevated ring-2 ring-current ${z.farbe}`
                          : 'bg-bg-tertiary text-text-secondary'}`}>
                {z.label}
              </button>
            ))}
          </div>
          <p className="text-caption2 text-text-tertiary mt-1.5">
            {zahler ? 'Nochmal antippen, um es wieder offen zu lassen.' : 'Kann auch offen bleiben.'}
          </p>
        </div>

        {/* Nochmal kaufen?
            Neben der Note, nicht statt ihr: die Note sagt, wie gut es war,
            der Daumen, ob es wieder in den Korb kommt. Wie beim Zahler
            freiwillig — nichts angetippt heisst "nicht beantwortet" und
            zaehlt in keiner Quote mit. */}
        <div className="panel-gray rounded-xl p-3">
          <div className="text-footnote font-semibold text-text-secondary mb-2">Nochmal kaufen?</div>
          <div className="space-y-2">
            {[
              { key: 'aek', person: PERSONEN[0], wert: wiederAek, setzen: setWiederAek },
              { key: 'real', person: PERSONEN[1], wert: wiederReal, setzen: setWiederReal },
            ].map((zeile) => (
              <div key={zeile.key} className="flex items-center gap-2">
                <span className={`text-caption1 font-medium w-20 flex-shrink-0 truncate ${zeile.person.farbe}`}>
                  {zeile.person.name}
                </span>
                <div className="flex gap-1.5 flex-1">
                  {[
                    { v: true, label: 'Ja', an: 'bg-system-green/20 text-text-primary ring-2 ring-system-green' },
                    { v: false, label: 'Nein', an: 'bg-system-red/20 text-text-primary ring-2 ring-system-red' },
                  ].map((o) => (
                    <button key={String(o.v)} type="button"
                            onClick={() => zeile.setzen(zeile.wert === o.v ? null : o.v)}
                            className={`flex-1 py-1.5 rounded-lg text-caption1 font-semibold transition-colors ${
                              zeile.wert === o.v ? o.an : 'bg-bg-tertiary text-text-secondary'}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-caption2 text-text-tertiary mt-1.5">
            {wiederAek == null && wiederReal == null
              ? 'Kann auch offen bleiben.'
              : 'Nochmal antippen, um es wieder offen zu lassen.'}
          </p>
        </div>

        <button type="submit" disabled={speichert} className="btn-primary w-full">
          {speichert ? 'Speichert…' : verkostung ? 'Änderungen sichern' : 'Eintragen'}
        </button>
      </form>
    </Modal>
  );
}
