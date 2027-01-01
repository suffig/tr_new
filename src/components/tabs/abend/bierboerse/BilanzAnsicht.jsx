import { Fragment, useMemo, useState } from 'react';
import {
  PERSONEN, abendKennzahlen, alkoholVerlauf, antiRekorde, brauereiStatistik,
  gesamtBilanz, geschmacksDuell, herkunftVerteilung, kategorienProfil, notenDrift,
  preisJe100ml, preisLeistung, sortenVorliebe, wiederkauf,
} from '../../../../utils/bierboerse';
import Icon from '../../../icons/Icon';
import Kraefteverhaeltnis from '../../../Kraefteverhaeltnis';
import { AbendeVerlauf } from '../BierVerlauf';
import { Notenvergleich } from './Bewertung';
import { Bestandskarte, Preisentwicklung, Trinkprofil } from './Bilanzkarten';
import { euro, note } from './formate';

/**
 * Bilanz über alle Börsen.
 *
 * Bis hierher endete jede Auswertung an der Börsengrenze: die Karte zeigte
 * einen Abend, das Bier-Detail ein Bier. Wie viel ihr insgesamt getrunken und
 * ausgegeben habt, wie sich das über die Abende entwickelt und wie weit euer
 * Geschmack auseinanderliegt, stand nirgends.
 */
export function BilanzAnsicht({ boersen, verkostungen, katalog }) {
  const b = useMemo(() => gesamtBilanz(boersen, verkostungen, katalog), [boersen, verkostungen, katalog]);
  const duell = useMemo(() => geschmacksDuell(verkostungen, katalog), [verkostungen, katalog]);
  const profil = useMemo(() => kategorienProfil(verkostungen), [verkostungen]);
  const sorten = useMemo(() => sortenVorliebe(verkostungen, katalog), [verkostungen, katalog]);
  const pl = useMemo(() => preisLeistung(verkostungen, katalog), [verkostungen, katalog]);
  const anti = useMemo(() => antiRekorde(verkostungen, boersen, katalog), [verkostungen, boersen, katalog]);
  const wieder = useMemo(() => wiederkauf(verkostungen, katalog), [verkostungen, katalog]);
  const drift = useMemo(() => notenDrift(verkostungen, boersen), [verkostungen, boersen]);
  const brauereien = useMemo(() => brauereiStatistik(verkostungen, katalog), [verkostungen, katalog]);
  const herkunft = useMemo(() => herkunftVerteilung(verkostungen, katalog), [verkostungen, katalog]);
  const staerke = useMemo(() => alkoholVerlauf(verkostungen, katalog), [verkostungen, katalog]);
  const je100 = useMemo(() => preisJe100ml(verkostungen, katalog), [verkostungen, katalog]);
  // Vorbelegt mit den beiden juengsten Abenden — die will man am ehesten
  // vergleichen, und so steht die Karte sofort mit Inhalt da.
  const [vergleichA, setVergleichA] = useState(null);
  const [vergleichB, setVergleichB] = useState(null);
  const sortierteBoersen = useMemo(
    () => [...(boersen || [])].sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || ''))),
    [boersen]);
  const linkeBoerse = sortierteBoersen.find((b) => b.id === vergleichA) || sortierteBoersen[0] || null;
  const rechteBoerse = sortierteBoersen.find((b) => b.id === vergleichB)
    || sortierteBoersen.find((b) => b.id !== linkeBoerse?.id) || null;
  const kennzahlenA = useMemo(
    () => abendKennzahlen(linkeBoerse, verkostungen, katalog), [linkeBoerse, verkostungen, katalog]);
  const kennzahlenB = useMemo(
    () => abendKennzahlen(rechteBoerse, verkostungen, katalog), [rechteBoerse, verkostungen, katalog]);

  const kommaEins = (n, stellen = 1) =>
    n == null ? '—' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: stellen });

  if (!boersen.length) {
    return (
      <div className="modern-card p-8 text-center">
        <Icon name="chart" size={30} strokeWidth={1.8} className="text-text-tertiary mx-auto mb-2" />
        <p className="text-text-muted">Noch keine Börse zum Auswerten.</p>
      </div>
    );
  }

  const maxGlaeser = Math.max(1, ...b.proBoerse.map((e) => e.glaeser));
  const aekSumme = b.proPerson[PERSONEN[0].team];
  const realSumme = b.proPerson[PERSONEN[1].team];

  const rekorde = [
    b.rekorde.groessterAbend && {
      id: 'gross', icon: 'beer', farbe: 'text-system-yellow', titel: 'Längster Abend',
      text: b.rekorde.groessterAbend.boerse.name + ' — ' + b.rekorde.groessterAbend.glaeser + ' Gläser.',
    },
    b.rekorde.teuersterAbend && {
      id: 'teuer', icon: 'euro', farbe: 'text-system-orange', titel: 'Teuerster Abend',
      text: b.rekorde.teuersterAbend.boerse.name + ' — ' + euro(b.rekorde.teuersterAbend.ausgaben) + '.',
    },
    b.rekorde.besterAbend && {
      id: 'best', icon: 'star', farbe: 'text-system-green', titel: 'Bester Abend',
      text: b.rekorde.besterAbend.boerse.name + ' — Schnitt ' + note(b.rekorde.besterAbend.schnitt) + '.',
    },
    b.rekorde.teuerstesGlas && {
      id: 'literTeuer', icon: 'trendingUp', farbe: 'text-system-red', titel: 'Teuerster Liter',
      text: (b.rekorde.teuerstesGlas.bier?.name || 'Unbekannt') + ' — ' + euro(b.rekorde.teuerstesGlas.preis) + ' je Liter.',
    },
    b.rekorde.guenstigstesGlas && {
      id: 'literGuenstig', icon: 'wallet', farbe: 'text-system-blue', titel: 'Günstigster Liter',
      text: (b.rekorde.guenstigstesGlas.bier?.name || 'Unbekannt') + ' — ' + euro(b.rekorde.guenstigstesGlas.preis) + ' je Liter.',
    },
    // Anti-Rekorde: wo die Erinnerung getruegt hat. Nur wenn dasselbe Bier
    // wirklich zweimal bewertet wurde.
    anti.absturz && {
      id: 'absturz', icon: 'trendingUp', farbe: 'text-system-red', titel: 'Enttäuschung beim Wiedersehen',
      text: anti.absturz.bier.name + ': ' + note(anti.absturz.erste.note) + ' auf '
        + anti.absturz.letzte.boerse.name + ' nur noch ' + note(anti.absturz.letzte.note) + '.',
    },
    anti.aufsteiger && {
      id: 'aufsteiger', icon: 'sparkles', farbe: 'text-system-green', titel: 'Beim zweiten Mal besser',
      text: anti.aufsteiger.bier.name + ': ' + note(anti.aufsteiger.erste.note) + ' auf '
        + anti.aufsteiger.letzte.boerse.name + ' schon ' + note(anti.aufsteiger.letzte.note) + '.',
    },
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      {/* Alles zusammen */}
      <div className="modern-card p-4">
        <div className="grid grid-cols-3 gap-2">
          {[
            ['Börsen', b.boersen],
            ['Biere', b.verschiedeneBiere],
            ['Gläser', b.glaeser],
            ['Liter', kommaEins(b.liter)],
            ['Ausgaben', euro(b.ausgaben)],
            ['Ø je Glas', b.glaeser ? euro(b.ausgaben / b.glaeser) : '—'],
          ].map(([label, wert]) => (
            <div key={label} className="text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary truncate">{wert}</div>
              <div className="text-caption2 text-text-tertiary">{label}</div>
            </div>
          ))}
        </div>
        {b.standardglaeser > 0 && (
          <p className="text-caption2 text-text-tertiary mt-3 pt-3 border-t border-border-light">
            Zusammen rund {kommaEins(b.standardglaeser)} Standardgläser reiner Alkohol
            über {b.boersen} {b.boersen === 1 ? 'Abend' : 'Abende'}.
          </p>
        )}
      </div>

      {/* Je Person über alles.
          Standen als zwei Karten nebeneinander, jede mit vier Zeilen
          "Schlüssel — Wert". Wer wissen wollte, ob er mehr getrunken oder mehr
          ausgegeben hat als der andere, musste die Zahlen quer über die Lücke
          zwischen den Karten vergleichen. Als geteilte Fläche ist genau das
          die Darstellung — dieselbe wie im Duell und in der Statistik. */}
      <div className="modern-card p-4">
        <div className="text-footnote font-semibold text-text-muted mb-1">Wer wie viel</div>
        <div className="divide-y divide-border-light">
          <Kraefteverhaeltnis
            label="Gläser" aek={aekSumme.glaeser} real={realSumme.glaeser}
            aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />
          <Kraefteverhaeltnis
            label="Liter" aek={aekSumme.ml / 1000} real={realSumme.ml / 1000}
            anzeige={(n) => kommaEins(n, 2)}
            aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />
          <Kraefteverhaeltnis
            label="Ausgaben" aek={aekSumme.ausgaben} real={realSumme.ausgaben}
            anzeige={(n) => euro(n)}
            aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />
          {/* Die Note nicht als geteilte Fläche, sondern auf ihrer Skala —
              warum, steht bei Notenvergleich. */}
          <Notenvergleich
            label="Ø Note (0–10)"
            aek={aekSumme.schnitt} real={realSumme.schnitt}
            aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />
        </div>
      </div>

      {/* Geschmacks-Duell */}
      {duell.anzahl > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Geschmacks-Duell</div>

          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary">
                {kommaEins(duell.einigkeit, 0)} %
              </div>
              <div className="text-caption2 text-text-tertiary">einig</div>
            </div>
            <div className="text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary">
                {note(duell.abstandSchnitt)}
              </div>
              <div className="text-caption2 text-text-tertiary">Ø Abstand</div>
            </div>
            <div className="text-center">
              <div className="stat-display text-[0.9375rem] num-tabular text-text-primary">{duell.anzahl}</div>
              <div className="text-caption2 text-text-tertiary">verglichen</div>
            </div>
          </div>

          {/* Je Kategorie: wer vergibt hier mehr Punkte */}
          {duell.proKategorie.length > 0 && (
            <div className="divide-y divide-border-light mb-3">
              {duell.proKategorie.map((k) => (
                <Notenvergleich
                  key={k.id} klein
                  label={k.label}
                  aek={k.aek} real={k.real}
                  aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />
              ))}
            </div>
          )}

          <div className="space-y-1.5 text-caption1">
            {/* Beide Namen mit IHRER Zahl. Vorher stand da "Philip bewertet
                strenger — 7,5 gegen 7,0", wobei die 7,5 Alexanders Schnitt
                war: der Satz nannte den einen und begann mit dem Wert des
                anderen. */}
            {duell.strenger && (
              <p className="text-text-secondary">
                <span className="text-system-blue font-semibold">Alexander</span>
                {' '}
                <span className="num-tabular text-text-primary">{note(duell.schnittAek)}</span>
                {' · '}
                <span className="text-system-red font-semibold">Philip</span>
                {' '}
                <span className="num-tabular text-text-primary">{note(duell.schnittReal)}</span>
                {' — '}
                {duell.strenger === 'AEK' ? 'Alexander' : 'Philip'} bewertet strenger.
              </p>
            )}
            {duell.streit && (
              <p className="text-text-secondary">
                {'Größter Streit: '}
                <span className="text-text-primary font-semibold">{duell.streit.bier?.name || 'Unbekannt'}</span>
                {' — '}
                <span className="num-tabular text-system-blue">{note(duell.streit.aek)}</span>
                {' gegen '}
                <span className="num-tabular text-system-red">{note(duell.streit.real)}</span>.
              </p>
            )}
            {duell.einigkeitsbier && (
              <p className="text-text-secondary">
                {'Da wart ihr euch einig: '}
                <span className="text-text-primary font-semibold">{duell.einigkeitsbier.bier?.name || 'Unbekannt'}</span>
                {' mit '}
                <span className="num-tabular">
                  {note((duell.einigkeitsbier.aek + duell.einigkeitsbier.real) / 2)}
                </span>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Preis-Leistung */}
      {pl.sieger && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Preis-Leistung</div>

          <div className="flex items-start gap-3 mb-3">
            <span className="w-10 h-10 rounded-xl bg-system-green/15 text-system-green flex items-center justify-center flex-shrink-0">
              <Icon name="award" size={20} strokeWidth={2.1} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-caption2 text-text-tertiary">Sieger nach Punkten je Euro</div>
              <div className="font-semibold text-text-primary truncate">{pl.sieger.bier.name}</div>
              <div className="text-caption2 text-text-secondary num-tabular">
                {note(pl.sieger.note)} von 10 für {euro(pl.sieger.literpreis)} je Liter
              </div>
            </div>
            <div className="text-center flex-shrink-0">
              <div className="stat-display text-xl text-system-green num-tabular leading-none">
                {note(pl.sieger.punkteJeEuro)}
              </div>
              <div className="text-caption2 text-text-tertiary mt-0.5">P/€</div>
            </div>
          </div>

          {/* Die Rangliste, damit die Zahl nachvollziehbar bleibt */}
          <div className="space-y-1.5">
            {pl.gerechnet.slice(0, 5).map((e, i) => {
              const anteil = pl.sieger.punkteJeEuro
                ? (e.punkteJeEuro / pl.sieger.punkteJeEuro) * 100 : 0;
              return (
                <div key={e.bier.id}>
                  <div className="flex items-baseline gap-2 text-caption2 mb-0.5">
                    <span className={`w-4 text-center font-bold flex-shrink-0 ${
                      i === 0 ? 'text-system-green' : 'text-text-tertiary'}`}>{i + 1}</span>
                    <span className="text-text-primary truncate">{e.bier.name}</span>
                    <span className="ml-auto num-tabular text-text-tertiary flex-shrink-0">
                      {euro(e.literpreis)}/l
                    </span>
                    <span className="num-tabular text-text-secondary w-8 text-right flex-shrink-0">
                      {note(e.punkteJeEuro)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden ml-6">
                    <div className="h-full rounded-full bg-system-green" style={{ width: `${anteil}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 space-y-1 text-caption1 text-text-secondary">
            {/* Gerechnet gegen gefuehlt — wenn beide auseinanderlaufen, ist
                das die eigentliche Aussage. */}
            {pl.gefuehlterSieger && (
              pl.einig ? (
                <p>
                  Eure eigene Preis-Leistungs-Note sieht es genauso:{' '}
                  <span className="text-text-primary font-semibold">{pl.gefuehlterSieger.bier.name}</span>
                  {' mit '}<span className="num-tabular">{note(pl.gefuehlterSieger.note)}</span>.
                </p>
              ) : (
                <p>
                  Gefühlt liegt allerdings{' '}
                  <span className="text-text-primary font-semibold">{pl.gefuehlterSieger.bier.name}</span>
                  {' vorn ('}<span className="num-tabular">{note(pl.gefuehlterSieger.note)}</span>
                  {' in der Kategorie Preis-Leistung) — die Rechnung kennt eben nicht, dass manches sein Geld wert ist.'}
                </p>
              )
            )}
            {pl.teuerUndMau && (
              <p>
                Am wenigsten fürs Geld gab es bei{' '}
                <span className="text-text-primary font-semibold">{pl.teuerUndMau.bier.name}</span>
                {': '}<span className="num-tabular">{euro(pl.teuerUndMau.literpreis)}</span>
                {' je Liter für '}<span className="num-tabular">{note(pl.teuerUndMau.note)}</span>
                {' Punkte.'}
              </p>
            )}
          </div>
          <p className="text-caption2 text-text-tertiary mt-2">
            Punkte je Euro = Durchschnittsnote geteilt durch den Literpreis. Der Literpreis,
            weil 0,3 l und 0,5 l sonst nicht vergleichbar sind.
          </p>
        </div>
      )}

      {/* Wo die Strenge sitzt */}
      {profil.length > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-1">Streng und milde</div>
          <p className="text-caption2 text-text-tertiary mb-2.5">
            Wie weit jede Kategorie über oder unter der Gesamtnote derselben Bewertung liegt.
          </p>
          <div className="space-y-2">
            {profil.map((k) => {
              // Der Balken geht von der Mitte nach links (strenger) oder
              // rechts (milder). Zwei Punkte Abstand fuellen ihn ganz aus —
              // mehr kommt in der Praxis kaum vor.
              const anteil = Math.min(Math.abs(k.abstand) / 2, 1) * 50;
              const streng = k.abstand < 0;
              return (
                <div key={k.id}>
                  <div className="flex items-baseline gap-2 text-caption2 mb-1">
                    <span className="text-text-secondary truncate">{k.label}</span>
                    <span className={`ml-auto num-tabular font-semibold flex-shrink-0 ${
                      streng ? 'text-system-red' : 'text-system-green'}`}>
                      {k.abstand > 0 ? '+' : ''}{note(k.abstand)}
                    </span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-border-light" />
                    <div className={`absolute inset-y-0 rounded-full ${streng ? 'bg-system-red' : 'bg-system-green'}`}
                         style={streng
                           ? { right: '50%', width: `${anteil}%` }
                           : { left: '50%', width: `${anteil}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          {profil[0] && profil[0].abstand < -0.3 && (
            <p className="text-caption1 text-text-secondary mt-2.5">
              Am strengsten seid ihr bei <span className="font-semibold text-text-primary">{profil[0].label}</span>
              {' — im Schnitt '}
              <span className="num-tabular">{note(Math.abs(profil[0].abstand))}</span>
              {' Punkte unter der Gesamtnote.'}
            </p>
          )}
        </div>
      )}

      {/* Sorten-Vorliebe */}
      {sorten.sorten.length > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-1">Wer mag was</div>
          <p className="text-caption2 text-text-tertiary mb-2.5">
            Durchschnittsnote je Sorte, getrennt nach euch beiden.
          </p>
          <div className="space-y-2">
            {sorten.sorten.map((e) => (
              <div key={e.art}>
                <div className="flex items-baseline gap-2 text-caption2 mb-1">
                  <span className="text-text-primary truncate">{e.art}</span>
                  <span className="ml-auto num-tabular text-system-blue font-semibold">{note(e.aek)}</span>
                  <span className="text-text-tertiary">:</span>
                  <span className="num-tabular text-system-red font-semibold">{note(e.real)}</span>
                </div>
                <div className="flex gap-0.5">
                  <div className="flex-1 h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                    <div className="h-full rounded-full bg-system-blue ml-auto"
                         style={{ width: `${((e.aek || 0) / 10) * 100}%` }} />
                  </div>
                  <div className="flex-1 h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                    <div className="h-full rounded-full bg-system-red"
                         style={{ width: `${((e.real || 0) / 10) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2.5 space-y-0.5 text-caption1 text-text-secondary">
            {sorten.lieblingAek && (
              <p>
                <span className="text-system-blue font-semibold">Alexander</span> mag{' '}
                <span className="text-text-primary font-semibold">{sorten.lieblingAek.art}</span> am liebsten
                {' ('}<span className="num-tabular">{note(sorten.lieblingAek.aek)}</span>{')'}.
              </p>
            )}
            {sorten.lieblingReal && (
              <p>
                <span className="text-system-red font-semibold">Philip</span> mag{' '}
                <span className="text-text-primary font-semibold">{sorten.lieblingReal.art}</span> am liebsten
                {' ('}<span className="num-tabular">{note(sorten.lieblingReal.real)}</span>{')'}.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Zwei Abende nebeneinander */}
      {sortierteBoersen.length > 1 && kennzahlenA && kennzahlenB && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Zwei Abende vergleichen</div>

          <div className="grid grid-cols-2 gap-2 mb-3">
            {[
              { wert: linkeBoerse.id, setzen: setVergleichA, farbe: 'text-system-blue' },
              { wert: rechteBoerse.id, setzen: setVergleichB, farbe: 'text-system-red' },
            ].map((seite, i) => (
              <select key={i} value={seite.wert}
                      onChange={(e) => seite.setzen(Number(e.target.value))}
                      className={`form-input w-full text-sm font-semibold ${seite.farbe}`}
                      aria-label={i === 0 ? 'Linker Abend' : 'Rechter Abend'}>
                {sortierteBoersen.map((bo) => (
                  <option key={bo.id} value={bo.id}>{bo.name}</option>
                ))}
              </select>
            ))}
          </div>

          {linkeBoerse.id === rechteBoerse.id ? (
            <p className="text-caption1 text-text-tertiary">Zweimal derselbe Abend — such rechts einen anderen aus.</p>
          ) : (
            <div className="space-y-1.5">
              {[
                ['Biere', kennzahlenA.biere, kennzahlenB.biere, false],
                ['Gläser', kennzahlenA.glaeser, kennzahlenB.glaeser, false],
                ['Liter', kennzahlenA.liter, kennzahlenB.liter, false, (n) => kommaEins(n)],
                ['Ausgaben', kennzahlenA.ausgaben, kennzahlenB.ausgaben, false, euro],
                ['Ø je Glas', kennzahlenA.jeGlas, kennzahlenB.jeGlas, true, euro],
                ['Ø Note', kennzahlenA.schnitt, kennzahlenB.schnitt, false, note],
              ].map(([label, a, bWert, wenigerIstBesser, form]) => {
                // Der bessere Wert wird hervorgehoben. Bei "Ø je Glas" ist
                // weniger besser — deshalb die Umkehrung, sonst stuende der
                // teurere Abend als Sieger da.
                //
                // Fehlt einer der beiden Werte, wird NICHTS hervorgehoben.
                // Mit `Number(null) || 0` waere ein Abend ohne Glaeser bei
                // "Ø je Glas" mit 0,00 € der guenstigste gewesen — und bei
                // "Ø Note" haette ein unbewerteter Abend eine 0 bekommen,
                // statt gar keine Aussage zu machen.
                const fehlt = a == null || bWert == null;
                const zahlA = Number(a) || 0, zahlB = Number(bWert) || 0;
                const gleich = fehlt || Math.abs(zahlA - zahlB) < 0.005;
                const aVorn = wenigerIstBesser ? zahlA < zahlB : zahlA > zahlB;
                const zeig = form || ((n) => (n == null ? '—' : String(n)));
                return (
                  <div key={label} className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-caption1">
                    <span className={`num-tabular text-right font-semibold ${
                      gleich ? 'text-text-secondary' : aVorn ? 'text-system-blue' : 'text-text-tertiary'}`}>
                      {zeig(a)}
                    </span>
                    <span className="text-caption2 text-text-tertiary text-center px-1">{label}</span>
                    <span className={`num-tabular font-semibold ${
                      gleich ? 'text-text-secondary' : aVorn ? 'text-text-tertiary' : 'text-system-red'}`}>
                      {zeig(bWert)}
                    </span>
                  </div>
                );
              })}
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-caption2 pt-1.5 border-t border-border-light">
                <span className="text-right text-text-primary truncate">{kennzahlenA.sieger?.bier?.name || '—'}</span>
                <span className="text-text-tertiary text-center px-1">Sieger</span>
                <span className="text-text-primary truncate">{kennzahlenB.sieger?.bier?.name || '—'}</span>
              </div>
              {/* Ohne diesen Satz bedeutet dieselbe Farbe zweimal etwas
                  anderes: bei "Gläser" den groesseren Wert, bei "Ø je Glas"
                  den kleineren. Farbig hervorgehoben ohne Erklaerung liest
                  sich das wie eine Auszeichnung fuer den teureren Abend. */}
              <p className="text-caption2 text-text-tertiary pt-1">
                Farbig steht der höhere Wert — bei „Ø je Glas“ der günstigere.
                Fehlt eine Angabe, bleibt die Zeile grau.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Verlauf über die Abende */}
      {b.proBoerse.length > 1 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Abend für Abend</div>
          <div className="space-y-2">
            {b.proBoerse.map((e) => (
              <div key={e.boerse.id}>
                <div className="flex items-baseline gap-2 text-caption2 mb-0.5">
                  <span className="text-text-primary truncate">{e.boerse.name}</span>
                  <span className="ml-auto num-tabular text-text-secondary flex-shrink-0">
                    {e.glaeser} {e.glaeser === 1 ? 'Glas' : 'Gläser'}
                  </span>
                  <span className="num-tabular text-text-tertiary w-8 text-right flex-shrink-0">
                    {note(e.schnitt)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                  <div className="h-full rounded-full bg-system-yellow"
                       style={{ width: `${(e.glaeser / maxGlaeser) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-caption2 text-text-tertiary mt-2">
            Balken zeigen die Gläser, die Zahl rechts die Durchschnittsnote des Abends.
          </p>
        </div>
      )}

      {/* Herkunft — das Land wird erfasst und war nie ausgewertet.
          Gezaehlt werden GLAESER, nicht Sorten: fuenf deutsche Biere einmal
          probiert sagen etwas anderes als ein belgisches, von dem ihr zehn
          getrunken habt. */}
      {herkunft.liste.length > 0 && (
        <div className="modern-card p-4">
          <div className="flex items-baseline justify-between gap-2 mb-2.5">
            <span className="text-footnote font-semibold text-text-muted">Herkunft</span>
            <span className="text-caption2 text-text-tertiary">{herkunft.gesamt} Gläser</span>
          </div>
          <div className="space-y-1.5">
            {herkunft.liste.slice(0, 6).map((x) => (
              <div key={x.land}>
                <div className="flex items-baseline gap-2 text-caption1">
                  <span className="text-text-primary truncate flex-1 min-w-0">{x.land}</span>
                  <span className="num-tabular text-text-secondary flex-shrink-0">
                    {x.glaeser} · {Math.round(x.anteil * 100)} %
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden mt-1">
                  <div className="h-full bg-system-indigo/70"
                       style={{ width: `${Math.max(3, x.anteil * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
          {/* Ohne Angabe nicht verschweigen: sonst summierte sich die
              Verteilung nicht auf das, was ihr getrunken habt. */}
          {herkunft.ohneAngabe > 0 && (
            <p className="text-caption2 text-text-tertiary mt-2">
              {herkunft.ohneAngabe} {herkunft.ohneAngabe === 1 ? 'Glas' : 'Gläser'} ohne Landangabe.
            </p>
          )}
        </div>
      )}

      <AbendeVerlauf boersen={boersen} verkostungen={verkostungen} katalog={katalog} />

      <Bestandskarte katalog={katalog} verkostungen={verkostungen} />

      <Trinkprofil verkostungen={verkostungen} katalog={katalog} />

      <Preisentwicklung verkostungen={verkostungen} boersen={boersen} katalog={katalog} />

      {/* Wird es im Lauf des Abends staerker? Wie die Notendrift nach
          POSITION, und nach Glaesern gewichtet — ein Doppelbock, von dem
          einer nippt, verschoebe den Schnitt sonst wie drei geteilte Halbe. */}
      {staerke.punkte.length >= 2 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-1">Stärke im Lauf des Abends</div>
          <p className="text-callout text-text-primary mb-2.5">
            {staerke.richtung === 'gleich'
              ? 'Ihr bleibt über den Abend bei ähnlicher Stärke.'
              : `Später am Abend wird es ${staerke.richtung} — ${kommaEins(Math.abs(staerke.unterschied))} Prozentpunkte.`}
          </p>
          <div className="flex items-end gap-1.5 h-20">
            {staerke.punkte.map((pt) => (
              <div key={pt.position} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-caption2 text-text-tertiary num-tabular">{kommaEins(pt.schnitt)}</span>
                <div className="w-full rounded-t bg-system-purple/70"
                     style={{ height: `${Math.max(6, (pt.schnitt / 12) * 100)}%` }} />
                <span className="text-caption2 text-text-tertiary num-tabular">{pt.position}.</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Preis je 100 ml — der ehrliche Vergleich zwischen 0,33 und 0,5.
          4,00 € fuer eine Halbe ist guenstiger als 3,20 € fuer eine 0,33,
          und genau das sieht man am Glaspreis nicht. */}
      {je100.liste.length > 1 && (
        <div className="modern-card p-4">
          <div className="flex items-baseline justify-between gap-2 mb-2.5">
            <span className="text-footnote font-semibold text-text-muted">Preis je 100 ml</span>
            <span className="text-caption2 text-text-tertiary">{je100.liste.length} Biere</span>
          </div>
          <div className="space-y-1.5">
            {je100.liste.slice(0, 6).map((x) => {
              const hoechst = je100.teuerstes?.je100 || 1;
              return (
                <div key={x.bier.id}>
                  <div className="flex items-baseline gap-2 text-caption1">
                    <span className="text-text-primary truncate flex-1 min-w-0">{x.bier.name}</span>
                    <span className="num-tabular text-text-secondary flex-shrink-0">
                      {euro(x.preis)} / {x.ml} ml
                    </span>
                    <span className="num-tabular font-semibold text-text-primary w-14 text-right flex-shrink-0">
                      {euro(x.je100)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden mt-1">
                    <div className="h-full bg-system-green/70"
                         style={{ width: `${Math.max(4, (x.je100 / hoechst) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-caption2 text-text-tertiary mt-2">
            Bei mehrfach getrunkenen Bieren gilt der jüngste Preis.
          </p>
        </div>
      )}

      {/* Brauereien — die Angabe lag laengst im Katalog, ausgewertet wurde nur
          die Sorte. Beim Einkauf ist "von wem" aber die nuetzlichere Frage:
          eine Sorte sagt, was ihr moegt, eine Brauerei sagt, wo ihr es
          bekommt. */}
      {brauereien.liste.length > 0 && (
        <div className="modern-card p-4">
          <div className="flex items-baseline justify-between gap-2 mb-2.5">
            <span className="text-footnote font-semibold text-text-muted">Brauereien</span>
            <span className="text-caption2 text-text-tertiary">
              {brauereien.liste.length} {brauereien.liste.length === 1 ? 'Brauerei' : 'Brauereien'}
            </span>
          </div>

          <div className="space-y-1.5">
            {brauereien.liste.slice(0, 6).map((x) => {
              const meiste = brauereien.liste[0].glaeser || 1;
              return (
                <div key={x.brauerei}>
                  <div className="flex items-baseline gap-2 text-caption1">
                    <span className="text-text-primary truncate flex-1 min-w-0">{x.brauerei}</span>
                    <span className="num-tabular text-text-secondary flex-shrink-0">
                      {x.glaeser} {x.glaeser === 1 ? 'Glas' : 'Gläser'}
                    </span>
                    {x.schnitt != null && (
                      <span className="num-tabular font-semibold text-text-primary w-8 text-right flex-shrink-0">
                        {kommaEins(x.schnitt)}
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden mt-1">
                    <div className="h-full bg-system-teal/70"
                         style={{ width: `${Math.max(4, (x.glaeser / meiste) * 100)}%` }} />
                  </div>
                  <div className="text-caption2 text-text-tertiary mt-0.5">
                    {x.biere} {x.biere === 1 ? 'Bier' : 'Biere'} · {euro(x.ausgaben)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Die beste Brauerei — erst ab genug Bewertungen. Bei EINEM Bier
              waere der "Schnitt der Brauerei" die Note dieses einen Bieres. */}
          {brauereien.beste.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border-light">
              <div className="text-caption2 text-text-tertiary mb-1">
                Bester Schnitt (ab {brauereien.mindestens} Bewertungen)
              </div>
              <div className="text-callout text-text-primary">
                <span className="font-semibold">{brauereien.beste[0].brauerei}</span>
                {' '}mit {kommaEins(brauereien.beste[0].schnitt)}
                <span className="text-text-tertiary">
                  {' '}aus {brauereien.beste[0].bewertet} Bewertungen
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nochmal kaufen — die Frage, die im Laden zaehlt.
          Die Quote rechnet nur mit beantworteten Faellen: ein uebersprungenes
          Feld ist kein "nein" und darf niemandem die Quote druecken. */}
      {wieder.beantwortet > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Nochmal kaufen</div>
          <Kraefteverhaeltnis
            label="Würden wieder" klein zusatz="Anteil der beantworteten Biere"
            aek={Math.round((wieder.anteilAek ?? 0) * 100)}
            real={Math.round((wieder.anteilReal ?? 0) * 100)}
            anzeige={(n) => `${n} %`}
            aekName={PERSONEN[0].name} realName={PERSONEN[1].name} />

          {wieder.einig.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border-light">
              <div className="text-caption2 text-text-tertiary mb-1.5">
                Beide wieder — die Einkaufsliste
              </div>
              <div className="flex flex-wrap gap-1.5">
                {wieder.einig.slice(0, 8).map((e) => (
                  <span key={e.verkostung.id} className="chip chip-sm chip-green">
                    {e.bier?.name || 'Unbekannt'}
                  </span>
                ))}
                {wieder.einig.length > 8 && (
                  <span className="chip chip-sm chip-gray">+{wieder.einig.length - 8}</span>
                )}
              </div>
            </div>
          )}

          {wieder.strittig.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border-light">
              <div className="text-caption2 text-text-tertiary mb-1.5">Uneinig</div>
              <div className="space-y-1">
                {wieder.strittig.slice(0, 5).map((e) => (
                  <div key={e.verkostung.id} className="flex items-center gap-2 text-caption1">
                    <span className="text-text-primary truncate flex-1 min-w-0">
                      {e.bier?.name || 'Unbekannt'}
                    </span>
                    <span className={`flex-shrink-0 font-medium ${
                      e.dafuer === 'aek' ? PERSONEN[0].farbe : PERSONEN[1].farbe}`}>
                      nur {e.dafuer === 'aek' ? PERSONEN[0].name : PERSONEN[1].name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Notendrift — braucht mindestens zwei Abende je Position, sonst waere
          eine "Position 9" ein einzelnes Bier und kein Trend. */}
      {drift.punkte.length >= 2 && (
        <div className="modern-card p-4">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-footnote font-semibold text-text-muted">Im Lauf des Abends</span>
            <span className="text-caption2 text-text-tertiary">{drift.abende} Abende</span>
          </div>
          <p className="text-callout text-text-primary mb-2.5">
            {drift.richtung === 'gleich'
              ? 'Eure Noten bleiben über den Abend stabil.'
              : `Später am Abend bewertet ihr ${drift.richtung} — ${kommaEins(Math.abs(drift.unterschied))} Punkte.`}
          </p>
          <div className="flex items-end gap-1.5 h-24">
            {drift.punkte.map((pt) => (
              <div key={pt.position} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-caption2 text-text-tertiary num-tabular">{kommaEins(pt.schnitt)}</span>
                <div className="w-full rounded-t bg-system-yellow/40"
                     style={{ height: `${Math.max(6, (pt.schnitt / 10) * 100)}%` }} />
                <span className="text-caption2 text-text-tertiary num-tabular">{pt.position}.</span>
              </div>
            ))}
          </div>
          <p className="text-caption2 text-text-tertiary mt-2">
            Nach Position im Abend, nicht nach Uhrzeit — eine Uhrzeit je Bier
            gibt es nicht. Und ihr sucht die Reihenfolge selbst aus: wer das
            Beste zum Schluss aufhebt, erzeugt einen Anstieg ganz ohne Milde.
          </p>
        </div>
      )}

      {/* Rekorde */}
      {rekorde.length > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2.5">Rekorde</div>
          <div className="space-y-2.5">
            {rekorde.map((r) => (
              <div key={r.id} className="flex items-start gap-2.5">
                <Icon name={r.icon} size={16} strokeWidth={2.2} className={`${r.farbe} flex-shrink-0 mt-0.5`} />
                <div className="min-w-0">
                  <div className="text-caption1 font-semibold text-text-primary">{r.titel}</div>
                  <div className="text-caption1 text-text-secondary">{r.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rechnung über alle Börsen — bewusst getrennt von den FIFA-Finanzen:
          Bier ist Privatvergnügen und hat mit dem Echtgeld-Ausgleich der
          Saison nichts zu tun. */}
      {b.rechnung.zugeordnet > 0 && (
        <div className="modern-card p-4">
          <div className="text-footnote font-semibold text-text-muted mb-2">Rechnung über alles</div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-caption1">
            <span />
            <span className="text-caption2 text-text-tertiary text-right">gezahlt</span>
            <span className="text-caption2 text-text-tertiary text-right">vertrunken</span>
            {PERSONEN.map((p) => (
              <Fragment key={p.key}>
                <span className={`font-semibold truncate ${p.farbe}`}>{p.name}</span>
                <span className="num-tabular text-text-secondary text-right">{euro(b.rechnung[p.team].bezahlt)}</span>
                <span className="num-tabular text-text-primary text-right">{euro(b.rechnung[p.team].getrunken)}</span>
              </Fragment>
            ))}
          </div>
          <div className="mt-2 pt-2 border-t border-border-light text-caption1">
            {Math.abs(b.rechnung.ausgleich) < 0.01 ? (
              <span className="text-system-green font-semibold">Ausgeglichen — über alle Abende hinweg quitt.</span>
            ) : (
              <span className="text-text-primary">
                <span className={b.rechnung.ausgleich > 0 ? 'text-system-red font-semibold' : 'text-system-blue font-semibold'}>
                  {b.rechnung.ausgleich > 0 ? 'Philip' : 'Alexander'}
                </span>
                {' schuldet '}
                {b.rechnung.ausgleich > 0 ? 'Alexander' : 'Philip'}
                {' insgesamt '}
                <span className="num-tabular font-bold">{euro(Math.abs(b.rechnung.ausgleich))}</span>.
              </span>
            )}
          </div>
          {b.rechnung.offeneRunden > 0 && (
            <p className="text-caption2 text-text-tertiary mt-1.5">
              {b.rechnung.offeneRunden === 1 ? 'Bei einem Bier' : `Bei ${b.rechnung.offeneRunden} Bieren`} steht kein
              Zahler ({euro(b.rechnung.offen)}) — nicht mitgerechnet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
