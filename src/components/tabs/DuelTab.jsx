import { useMemo, useState } from 'react';
import Kraefteverhaeltnis from '../Kraefteverhaeltnis';
import { dez } from '../../utils/zahlen';
import Icon from '../icons/Icon';
import TeamLogo from '../TeamLogo';
import LoadingSpinner from '../LoadingSpinner';
import HorizontalNavigation from '../HorizontalNavigation';
import SeasonView from './SeasonView';
import RecordsView from './RecordsView';
import SpielerListe from './duell/SpielerListe';
import SpielerVergleich from './duell/SpielerVergleich';
import SperrenUebersicht from './duell/SperrenUebersicht';
import SaisonBild from './duell/SaisonBild';
import KaderVerlauf from './duell/KaderVerlauf';
import VereinsBilanz from './duell/VereinsBilanz';
import { useSupabaseQuery } from '../../hooks/useSupabase';
import { aggregatePlayers } from '../../utils/playerIdentity';
import { saisonNummern } from '../../utils/saisonNummern';
import { getCurrentFifaVersion } from '../../utils/fifaVersionManager';
import { LEGACY_SAISONS, siegeGesamt } from '../../utils/legacySaison';
import { spielerStatistik, summenJePerson } from '../../utils/spielerStatistik';
import {
  computeAchievements, computeDuel, computeEvenings, gesamtBilanz, haeufigsteErgebnisse,
  serienUndZuNull, tordifferenzen, toreJeSpiel,
} from '../../utils/duell';
import { Gegenueber, Karte, StatCard } from './duell/Karten';
import { WrappedView } from './duell/Rueckblick';
import BilanzJeSaison from './duell/BilanzJeSaison';

export default function DuelTab() {
  // skipFifaFilter → all matches across every FIFA version (all-time rivalry);
  // the Saison sub-view then splits them back out per version.
  const { data: matches, loading: mLoading, error: mError, refetch: refetchMatches } = useSupabaseQuery('matches', '*', { skipFifaFilter: true });
  const { data: players } = useSupabaseQuery('players', '*', { skipFifaFilter: true });
  const { data: managers } = useSupabaseQuery('manager', '*');
  // Auszeichnungen und Sperren ueber ALLE Saisons — 1111 bzw. 322 Eintraege,
  // die im Duell bisher nirgends auftauchten.
  const { data: sdsAlle } = useSupabaseQuery('spieler_des_spiels', '*', { skipFifaFilter: true });
  const { data: sperrenAlle } = useSupabaseQuery('bans', '*', { skipFifaFilter: true });

  const aekName = managers?.find((m) => m.id === 1)?.name || 'Alexander';
  const realName = managers?.find((m) => m.id === 2)?.name || 'Philip';

  const resolveName = useMemo(() => {
    return (idOrName) => {
      if (idOrName == null) return null;
      if (typeof idOrName === 'string' && !/^\d+$/.test(idOrName)) return idOrName;
      const p = (players || []).find((pl) => pl.id === idOrName || String(pl.id) === String(idOrName));
      return p?.name || (typeof idOrName === 'string' ? idOrName : null);
    };
  }, [players]);

  const dRaw = useMemo(() => computeDuel(matches, resolveName), [matches, resolveName]);

  // Saisonnummern aus derselben Quelle wie die Saisonansicht.
  const nummern = useMemo(
    () => saisonNummern(matches, players, getCurrentFifaVersion()),
    [matches, players]
  );

  // Altsaisons ohne Einzelspiele tauchen in seasonH2H nicht auf — die kennt nur
  // Saisons, aus denen es Spiele GIBT. Wo eine Bilanz ueberliefert ist (FC16),
  // gehoert sie trotzdem in die Liste, sonst fehlt eine ganze Saison.
  const alleBilanzen = useMemo(() => {
    const ausSpielen = dRaw.seasonH2H.map((s) => ({ ...s, quelle: 'spiele' }));
    const bekannt = new Set(ausSpielen.map((s) => s.version));
    const ausListe = [];
    for (const [version, info] of Object.entries(LEGACY_SAISONS)) {
      if (bekannt.has(version)) continue;
      if (!info.bilanz) {
        // FC15 hat gar keine Bilanz — aus der Zeit sind nur Strichlisten fuer
        // Tore und Auszeichnungen ueberliefert, keine Ergebnisse. Die Saison
        // trotzdem auffuehren: eine Luecke in der Reihe laesst einen suchen,
        // und "gibt es nicht" ist etwas anderes als "war nicht dabei".
        ausListe.push({ version, aekW: 0, realW: 0, draws: 0, quelle: 'ohne' });
        continue;
      }
      ausListe.push({
        version,
        aekW: siegeGesamt(info.bilanz.AEK),
        realW: siegeGesamt(info.bilanz.Real),
        draws: info.bilanz.unentschieden || 0,
        // Nicht jede Altsaison hat Tore — FC16 zaehlte nur Siege. Dann bleibt
        // die Zeile ohne Torangabe, statt eine 0:0 zu behaupten.
        aekG: info.bilanz.AEK?.tore ?? null,
        realG: info.bilanz.Real?.tore ?? null,
        spiele: info.bilanz.spiele || null,
        quelle: 'strichliste',
      });
    }
    return [...ausSpielen, ...ausListe].sort(
      (a, b) => (nummern.get(a.version) ?? 99) - (nummern.get(b.version) ?? 99)
    );
  }, [dRaw.seasonH2H, nummern]);

  // Torschuetzen kommen aus den SPIELERZEILEN, nicht aus den Match-Torlisten.
  // Grund: players.goals ist der gepflegte Karrierestand je Saison, waehrend
  // die Torlisten nur so weit zurueckreichen, wie Spiele erhalten sind. Und
  // derselbe Mensch hat pro Saison eine eigene Zeile — teils unter anderem
  // Team (Benzema AEK -> Ehemalige) oder in anderer Schreibweise
  // ("St Juste" / "St. Juste"). aggregatePlayers fasst das zusammen.
  const career = useMemo(() => aggregatePlayers(players), [players]);

  const d = useMemo(() => {
    const liste = career
      .filter((p) => p.goals > 0)
      .slice(0, 5)
      .map((p) => ({
        name: p.name,
        goals: p.goals,
        seasons: p.seasons.filter((s) => s.goals > 0),
        teams: p.teams,
      }));
    return { ...dRaw, topScorers: liste, topScorer: liste[0] || null };
  }, [dRaw, career]);
  const [view, setView] = useState('uebersicht');
  const [mode, setMode] = useState('alltime'); // Übersicht: All-Time vs. Saison
  const achievements = useMemo(
    () => computeAchievements(matches, resolveName, { aek: aekName, real: realName }),
    [matches, resolveName, aekName, realName]
  );
  const evenings = useMemo(() => computeEvenings(matches), [matches]);

  // Alles ueber ALLE Saisons — erfasste Spiele plus die gezaehlten Bilanzen
  // der Altsaisons. Der Kopf behauptete das schon, rechnete es aber nicht.
  const gesamt = useMemo(() => gesamtBilanz(dRaw), [dRaw]);
  const ergebnisse = useMemo(() => haeufigsteErgebnisse(matches), [matches]);
  const diffs = useMemo(() => tordifferenzen(matches), [matches]);
  const serien = useMemo(() => serienUndZuNull(matches), [matches]);
  const personen = useMemo(
    () => summenJePerson(spielerStatistik({ players, sds: sdsAlle, bans: sperrenAlle })),
    [players, sdsAlle, sperrenAlle]
  );

  if (mLoading) return <LoadingSpinner message="Lade Duell…" />;

  if (mError && !matches) {
    return (
      <div className="p-4 text-center py-12">
        <div className="text-system-red mb-4 flex justify-center">
          <Icon name="warning" size={28} strokeWidth={2} />
        </div>
        <p className="text-text-muted mb-4">Fehler beim Laden der Duell-Daten</p>
        <button onClick={refetchMatches} className="btn-primary">Erneut versuchen</button>
      </div>
    );
  }

  /**
   * NEUN REITER IN EINER LEISTE WAREN ZU VIELE.
   *
   * Sie passten auf keinen Handybildschirm; man musste waagerecht scrollen,
   * um ueberhaupt zu sehen, was es gibt — und was rechts aus dem Bild ragte,
   * fand man nur durch Zufall. Jetzt drei Gruppen, und erst innerhalb einer
   * Gruppe die einzelnen Ansichten.
   *
   * Der Schnitt folgt der FRAGE, nicht der Technik:
   *   Duell   — wie steht es zwischen uns beiden
   *   Spieler — wer ist wie gut, wer fehlt, wer war wann da
   *   Saison  — was war in einem bestimmten Jahr
   *
   * Die zweite Leiste hat hoechstens vier Eintraege und passt damit ohne
   * Scrollen; die erste hat drei.
   */
  const gruppen = [
    { id: 'duell', label: 'Duell', iconName: 'zap', views: [
      { id: 'uebersicht', label: 'Übersicht' },
      { id: 'rekorde', label: 'Rekorde' },
      { id: 'rueckblick', label: 'Saison-Bild' },
      { id: 'vereine', label: 'Vereine' },
    ] },
    { id: 'spieler', label: 'Spieler', iconName: 'users', views: [
      { id: 'torschuetzen', label: 'Bestenliste' },
      { id: 'vergleich', label: 'Vergleich' },
      { id: 'sperren', label: 'Sperren' },
      { id: 'kaderverlauf', label: 'Kader' },
    ] },
  ];
  // Die Gruppe "Saison" (Hall of Fame, Saison-Vergleich) ist in die Statistik
  // gezogen. Sie werten eine SAISON aus, nicht das Verhaeltnis der beiden
  // Personen — und im Duell liessen sie die Leiste auf neun Reiter anwachsen.
  // Was hier bleibt, beantwortet genau zwei Fragen: wie steht es zwischen
  // uns, und wer ist wie gut.
  // Zu welcher Gruppe gehoert die gerade gewaehlte Ansicht? Ueber die
  // Ansicht bestimmt, nicht ueber einen zweiten Zustand — sonst koennten
  // Gruppe und Ansicht auseinanderlaufen.
  const aktiveGruppe = gruppen.find((g) => g.views.some((v) => v.id === view)) || gruppen[0];
  const views = gruppen.map((g) => ({ id: g.views[0].id, label: g.label, iconName: g.iconName }));
  // Nur das, was tatsaechlich passiert ist — nicht Erreichbares mit
  // Fortschrittsbalken.
  const besondereMomente = achievements.filter((a) => a.unlocked && a.context);

  // Deutsches Komma: zwei Karten weiter steht "Ø 4,3 pro Spiel" — dieselbe
  // Art Zahl darf nicht einmal mit Punkt und einmal mit Komma dastehen.
  const toreProSpiel = dez(toreJeSpiel(gesamt), 1);
  const fmtEuro = (n) => `${(n / 1).toLocaleString('de-DE')} €`;
  const fmtDate = (s) => s ? new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';

  return (
    <div className="p-4 pb-24 space-y-4">
      <HorizontalNavigation views={views}
                            selectedView={aktiveGruppe.views[0].id}
                            onViewChange={setView} />

      {/* Zweite Leiste nur, wo es innerhalb der Gruppe ueberhaupt eine Wahl
          gibt — bei einer einzigen Ansicht waere sie eine Zeile ohne
          Funktion. */}
      {aktiveGruppe.views.length > 1 && (
        <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl">
          {aktiveGruppe.views.map((v) => (
            <button key={v.id} type="button" onClick={() => setView(v.id)}
                    aria-pressed={view === v.id}
                    className={`flex-1 py-1.5 rounded-lg text-caption2 font-semibold transition-colors ${
                      view === v.id ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'}`}>
              {v.label}
            </button>
          ))}
        </div>
      )}

      {view === 'rekorde' ? (
        <RecordsView matches={matches} players={players} aekName={aekName} realName={realName} />
      ) : view === 'torschuetzen' ? (
        <SpielerListe players={players} loading={!players} />
      ) : view === 'vereine' ? (
        <VereinsBilanz matches={matches} loading={!matches} />
      ) : view === 'kaderverlauf' ? (
        <KaderVerlauf players={players} loading={!players} />
      ) : view === 'sperren' ? (
        <SperrenUebersicht players={players} bans={sperrenAlle} loading={!players} />
      ) : view === 'vergleich' ? (
        <SpielerVergleich players={players} sds={sdsAlle} bans={sperrenAlle} loading={!players} />
      ) : view === 'rueckblick' ? (
        <SaisonBild matches={matches} players={players} sds={sdsAlle} nummern={nummern}
                    aekName={aekName} realName={realName}
                    gesamt={<WrappedView d={d} aekName={aekName} realName={realName} />} />
      ) : (
        /* Übersicht: All-Time ↔ Saison */
        <>
          <div className="flex gap-1 p-1 bg-bg-tertiary rounded-xl">
            {[['alltime', 'All-Time'], ['saison', 'Saison']].map(([m, label]) => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 py-1.5 rounded-lg text-footnote font-semibold transition-colors ${
                  mode === m ? 'bg-bg-secondary text-text-primary shadow-sm' : 'text-text-secondary'
                }`}>
                {label}
              </button>
            ))}
          </div>
          {mode === 'saison' ? (
            <SeasonView matches={matches} players={players} aekName={aekName} realName={realName} />
          ) : !gesamt.total ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-system-orange/12 text-system-orange flex items-center justify-center">
                <Icon name="zap" size={30} strokeWidth={1.8} />
              </div>
              <p className="text-text-muted">Noch keine Spiele erfasst.</p>
              <p className="text-footnote text-text-tertiary mt-1">Sobald ihr spielt, entsteht hier eure Bilanz.</p>
            </div>
          ) : (
            <>
      {/* Hero scoreboard — broadcast look: team-colour gradient + big numerals.
          Bewusst OHNE Vereinsnamen: die Zahlen laufen ueber alle Saisons, die
          Vereine wechseln aber je Saison (FC25 AEK/Real, FC26 Dynamo/Schalke).
          Ein Vereinsname haette hier die Bilanz der einen Saison unter dem
          Namen einer anderen ausgewiesen. Die Personen bleiben konstant. */}
      <div className="modern-card p-5 relative overflow-hidden verlauf-duell">
        <div className="text-caption2 text-text-tertiary text-center mb-2">
          Über alle Saisons · {alleBilanzen.length} Saisons
        </div>
        <div className="flex items-stretch">
          <div className="flex-1 flex flex-col items-center text-center">
            <TeamLogo team="aek" size="md" />
            <div className="mt-2 text-footnote font-semibold text-system-blue truncate max-w-full">{aekName}</div>
            <div className="mt-1 text-[54px] leading-none font-black tracking-tight tabular-nums text-system-blue">{gesamt.aekW}</div>
            <div className="text-caption2 text-text-tertiary">Siege</div>
          </div>

          <div className="flex flex-col items-center justify-center px-2">
            <div className="text-title3 font-bold text-text-tertiary">{gesamt.draws}</div>
            <div className="text-caption2 text-text-tertiary">Remis</div>
            <div className="mt-2 text-[10px] text-text-muted">{gesamt.total} Spiele</div>
          </div>

          <div className="flex-1 flex flex-col items-center text-center">
            <TeamLogo team="real" size="md" />
            <div className="mt-2 text-footnote font-semibold text-system-red truncate max-w-full">{realName}</div>
            <div className="mt-1 text-[54px] leading-none font-black tracking-tight tabular-nums text-system-red">{gesamt.realW}</div>
            <div className="text-caption2 text-text-tertiary">Siege</div>
          </div>
        </div>

        {/* Win-share bar */}
        <div className="mt-4 h-2.5 rounded-full overflow-hidden bg-bg-tertiary flex">
          <div className="bg-system-blue h-full" style={{ width: `${(gesamt.aekW / gesamt.total) * 100}%` }} />
          <div className="bg-text-tertiary/40 h-full" style={{ width: `${(gesamt.draws / gesamt.total) * 100}%` }} />
          <div className="bg-system-red h-full" style={{ width: `${(gesamt.realW / gesamt.total) * 100}%` }} />
        </div>

        {/* Herkunft der Zahlen. Erfasste Spiele lassen sich nachschlagen,
            gezaehlte nicht — und aus FC15 ist ueberhaupt keine Bilanz da. */}
        <p className="mt-3 text-caption2 text-text-tertiary text-center">
          {gesamt.erfasst} Spiele erfasst
          {gesamt.gezaehlt > 0 ? ` · ${gesamt.gezaehlt} aus Strichlisten gezählt` : ''}
          {gesamt.ohneBilanz.length > 0 ? ` · ${gesamt.ohneBilanz.join(', ')} ohne Bilanz` : ''}
        </p>
      </div>

      {/* Form (last 10) */}
      <Karte icon="chart" iconClass="text-system-green" titel="Formkurve"
             zusatz={`letzte ${d.last10.length} · erfasst`}>
        <div className="flex flex-wrap gap-1.5">
          {d.last10.map((r, i) => (
            <span
              key={i}
              title={r === 'AEK' ? aekName : r === 'Real' ? realName : 'Remis'}
              className={`w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold text-white ${
                r === 'AEK' ? 'bg-system-blue' : r === 'Real' ? 'bg-system-red' : 'bg-text-tertiary/50'
              }`}
            >
              {r === 'D' ? '–' : r === 'AEK' ? 'A' : 'P'}
            </span>
          ))}
          <span className="text-[10px] text-text-tertiary self-center ml-1">neueste zuerst</span>
        </div>
      </Karte>

      {/* Kräfteverhältnis statt Kacheln.
          Torverhältnis, Siegquote und Preisgeld standen als drei Kacheln
          nebeneinander, jede mit zwei Zahlen und einem Doppelpunkt. Die
          Siegquote war dabei die Prozentfassung derselben Zahlen, die die
          Kopfkarte schon als Balken zeigt. Jetzt eine Fläche, die sich
          teilt — und die Quote braucht es nicht mehr, sie IST der Balken. */}
      <div className="modern-card p-4">
        <div className="text-footnote font-semibold text-text-muted mb-1">Kräfteverhältnis</div>
        <div className="divide-y divide-border-light">
          <Kraefteverhaeltnis
            label="Siege" zusatz={`${gesamt.total} Spiele${gesamt.draws ? ` · ${gesamt.draws} Remis` : ''}`}
            aek={gesamt.aekW} real={gesamt.realW}
            aekName={aekName} realName={realName} />
          <Kraefteverhaeltnis
            label="Tore" zusatz={`Ø ${toreProSpiel} je Spiel · ${gesamt.toreAus} Saisons`}
            aek={gesamt.aekG} real={gesamt.realG}
            aekName={aekName} realName={realName} />
          <Kraefteverhaeltnis
            label="Preisgeld" zusatz="erfasst"
            aek={d.prizeA} real={d.prizeR}
            anzeige={(n) => fmtEuro(n)}
            aekName={aekName} realName={realName} />
          {(serien.zuNull.AEK + serien.zuNull.Real) > 0 && (
            <Kraefteverhaeltnis
              label="Zu-Null-Siege" zusatz="erfasst"
              aek={serien.zuNull.AEK} real={serien.zuNull.Real}
              aekName={aekName} realName={realName} />
          )}
          {(serien.laengste.AEK + serien.laengste.Real) > 0 && (
            <Kraefteverhaeltnis
              label="Längste Serie" zusatz="Siege in Folge · erfasst"
              aek={serien.laengste.AEK} real={serien.laengste.Real}
              aekName={aekName} realName={realName} />
          )}
        </div>
      </div>

      {/* Was nur einer Seite gehört, bleibt eine Kachel — ein Balken für
          "aktuelle Serie" hätte nichts zu teilen. */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard iconName="zap" iconClass="text-system-orange" label="Aktuelle Serie" zusatz="erfasst">
          {d.streak ? (
            <>
              <span className={`text-title3 font-bold ${d.streak.who === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>
                {d.streak.len}×
              </span>
              <div className="text-[11px] text-text-tertiary mt-0.5">
                in Folge · {d.streak.who === 'AEK' ? aekName : realName}
              </div>
            </>
          ) : (
            <span className="text-footnote text-text-tertiary">—</span>
          )}
        </StatCard>

        <StatCard iconName="trophy" iconClass="text-system-yellow" label="Höchster Sieg" zusatz="erfasst">
          {d.biggest.margin >= 0 ? (
            <>
              <span className={`text-title3 font-bold ${d.biggest.winner === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>
                {d.biggest.score}
              </span>
              <div className="text-[11px] text-text-tertiary mt-0.5">
                {d.biggest.winner === 'AEK' ? aekName : realName} · {fmtDate(d.biggest.date)}
              </div>
            </>
          ) : <span className="text-footnote text-text-tertiary">—</span>}
        </StatCard>
      </div>

      {/* Top-Torschützen (all-time) */}
      {d.topScorers.length > 0 && (
        <Karte icon="star" iconClass="text-system-orange" titel="Top-Torschützen"
               zusatz="alle Saisons">
          <div className="space-y-1.5">
            {d.topScorers.map((s, i) => (
              <div key={s.name} className="flex items-center gap-3">
                <span className={`w-5 text-center text-sm font-bold ${i === 0 ? 'text-system-yellow' : i === 2 ? 'text-system-orange' : 'text-text-tertiary'}`}>{i + 1}</span>
                <span className="flex-1 text-sm font-medium text-text-primary truncate">{s.name}</span>
                <div className="w-16 h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                  <div className="h-full bg-system-orange/70" style={{ width: `${(s.goals / d.topScorers[0].goals) * 100}%` }} />
                </div>
                <span className="text-sm font-bold tabular-nums w-6 text-right">{s.goals}</span>
              </div>
            ))}
          </div>
        </Karte>
      )}

      {/* Head-to-Head je Saison */}
      {alleBilanzen.length > 0 && (
        <BilanzJeSaison alleBilanzen={alleBilanzen} nummern={nummern} />
      )}

      {/* Abendform: jede Spielposition einzeln, nicht mehr ab 3 zusammengefasst */}
      {evenings.length > 1 && (
        <Karte icon="beer" iconClass="text-system-orange" titel="Abendform"
               zusatz={`${evenings.length} Positionen`}
               hinweis="Wie weit trägt die Form über den Abend? Spiel 1 ist nüchtern, danach wird es ehrlicher.">
          <div className="space-y-2.5">
            {evenings.map((b) => {
              const tot = b.games || 1;
              return (
                <div key={b.pos}>
                  <div className="flex items-center justify-between text-[11px] mb-0.5">
                    <span className="text-text-secondary font-medium">{b.label}</span>
                    <span className="tabular-nums">
                      <span className="text-system-blue font-semibold">{b.aekW}</span>
                      <span className="text-text-tertiary"> · {b.draws} · </span>
                      <span className="text-system-red font-semibold">{b.realW}</span>
                      <span className="text-text-tertiary"> ({b.games})</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-bg-tertiary flex">
                    <div className="bg-system-blue h-full" style={{ width: `${(b.aekW / tot) * 100}%` }} />
                    <div className="bg-text-tertiary/40 h-full" style={{ width: `${(b.draws / tot) * 100}%` }} />
                    <div className="bg-system-red h-full" style={{ width: `${(b.realW / tot) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Karte>
      )}

      {/* Abendbilanz: wer holt den ABEND, nicht nur einzelne Spiele */}
      {(serien.abende.AEK + serien.abende.Real + serien.abende.geteilt) > 1 && (
        <Karte icon="calendar" iconClass="text-system-purple" titel="Gewonnene Abende"
               zusatz={`${serien.abende.AEK + serien.abende.Real + serien.abende.geteilt} Abende`}
               hinweis={serien.abende.geteilt
                 ? `${serien.abende.geteilt} ${serien.abende.geteilt === 1 ? 'Abend ging' : 'Abende gingen'} unentschieden aus.`
                 : null}>
          <Gegenueber aek={serien.abende.AEK} real={serien.abende.Real}
                      aekName={aekName} realName={realName} />
        </Karte>
      )}

      {/* Wie deutlich faellt ein Sieg aus — volle Verteilung */}
      {diffs.length > 0 && (
        <Karte icon="chart" iconClass="text-system-teal" titel="Deutlichkeit der Siege"
               zusatz={`${diffs.reduce((s, x) => s + x.gesamt, 0)} Entscheidungen`}
               hinweis="Je weiter rechts, desto klarer ging das Spiel aus.">
          <div className="space-y-1.5">
            {diffs.map((x) => {
              const max = Math.max(...diffs.map((y) => y.gesamt), 1);
              return (
                <div key={x.diff} className="flex items-center gap-2">
                  <span className="w-14 text-caption2 text-text-secondary flex-shrink-0 num-tabular">
                    {x.diff} {x.diff === 1 ? 'Tor' : 'Tore'}
                  </span>
                  <div className="flex-1 h-3 rounded-full bg-bg-tertiary overflow-hidden flex"
                       style={{ maxWidth: `${(x.gesamt / max) * 100}%` }}>
                    <div className="bg-system-blue h-full" style={{ width: `${(x.aek / x.gesamt) * 100}%` }} />
                    <div className="bg-system-red h-full" style={{ width: `${(x.real / x.gesamt) * 100}%` }} />
                  </div>
                  <span className="text-caption2 text-text-tertiary num-tabular w-6 text-right flex-shrink-0">
                    {x.gesamt}
                  </span>
                </div>
              );
            })}
          </div>
        </Karte>
      )}

      {/* Haeufigste Endstaende */}
      {ergebnisse.length > 1 && (
        <Karte icon="football" iconClass="text-system-green" titel="Häufigste Ergebnisse"
               zusatz={`aus ${d.total} Spielen`}>
          <div className="grid grid-cols-3 gap-2">
            {ergebnisse.map((e) => (
              <div key={e.ergebnis}
                   className={`rounded-xl px-2 py-2 text-center ${
                     e.sieger === 'AEK' ? 'panel-blue' : e.sieger === 'Real' ? 'panel-red' : 'panel-gray'}`}>
                <div className="stat-display text-lg num-tabular text-text-primary">{e.ergebnis}</div>
                <div className="text-caption2 text-text-tertiary">{e.anzahl}×</div>
              </div>
            ))}
          </div>
        </Karte>
      )}

      {/* Auszeichnungen — 1111 Eintraege lagen in der Datenbank und tauchten
          im Duell nirgends auf. Aus ALLEN Saisons, auch den gezaehlten. */}
      {(personen.AEK.sds + personen.Real.sds) > 0 && (
        <Karte icon="star" iconClass="text-system-blue" titel="Spieler des Spiels"
               zusatz={`${personen.AEK.sds + personen.Real.sds + personen.Ehemalige.sds} vergeben`}
               hinweis={personen.Ehemalige.sds > 0
                 ? `${personen.Ehemalige.sds} entfallen auf Spieler ohne Teamzuordnung.`
                 : null}>
          <Gegenueber aek={personen.AEK.sds} real={personen.Real.sds}
                      aekName={aekName} realName={realName} />
        </Karte>
      )}

      {/* Disziplin — Sperren nach Art. Ebenfalls neu im Duell. */}
      {(personen.AEK.sperren + personen.Real.sperren) > 0 && (
        <Karte icon="ban" iconClass="text-system-red" titel="Disziplin"
               zusatz={`${personen.AEK.sperren + personen.Real.sperren + personen.Ehemalige.sperren} Sperren`}
               hinweis={`Zusammen ${personen.AEK.sperrSpiele + personen.Real.sperrSpiele + personen.Ehemalige.sperrSpiele} verpasste Spiele.`}>
          <Gegenueber aek={personen.AEK.sperren} real={personen.Real.sperren}
                      aekName={aekName} realName={realName} />
          {/* Aufschluesselung nach Art: Rot und Verletzung sind zwei sehr
              verschiedene Aussagen ueber jemanden. */}
          <div className="mt-3 space-y-1.5">
            {[...new Set([
              ...Object.keys(personen.AEK.arten),
              ...Object.keys(personen.Real.arten),
            ])].sort().map((art) => {
              const a = personen.AEK.arten[art] || 0;
              const r = personen.Real.arten[art] || 0;
              const max = Math.max(a, r, 1);
              return (
                <div key={art} className="flex items-center gap-2">
                  <span className="w-28 text-caption2 text-text-secondary truncate flex-shrink-0">{art}</span>
                  <span className="num-tabular text-caption2 text-system-blue w-6 text-right">{a}</span>
                  <div className="flex-1 flex items-center gap-0.5">
                    <div className="flex-1 h-2 rounded-l-full bg-bg-tertiary overflow-hidden flex justify-end">
                      <div className="h-full bg-system-blue" style={{ width: `${(a / max) * 100}%` }} />
                    </div>
                    <div className="flex-1 h-2 rounded-r-full bg-bg-tertiary overflow-hidden">
                      <div className="h-full bg-system-red" style={{ width: `${(r / max) * 100}%` }} />
                    </div>
                  </div>
                  <span className="num-tabular text-caption2 text-system-red w-6">{r}</span>
                </div>
              );
            })}
          </div>
        </Karte>
      )}

      {/* Bestmarken, die es vorher nicht gab */}
      <div className="grid grid-cols-2 gap-3">
        <Karte icon="trophy" iconClass="text-system-yellow" titel="Längste Siegesserie">
          <Gegenueber aek={serien.laengste.AEK} real={serien.laengste.Real}
                      aekName={aekName} realName={realName} klein />
        </Karte>
        <Karte icon="ban" iconClass="text-system-teal" titel="Zu-Null-Siege">
          <Gegenueber aek={serien.zuNull.AEK} real={serien.zuNull.Real}
                      aekName={aekName} realName={realName} klein />
        </Karte>
      </div>

      {/* Besondere Momente. Standen frueher als eigener Bereich "Erfolge" mit
          Fortschrittsbalken — als Sammelspiel gedacht, aber das hier sind
          schlicht Tatsachen aus euren Spielen. Deshalb nur noch die, die es
          wirklich gab, als Info-Zeilen. */}
      {besondereMomente.length > 0 && (
        <Karte icon="sparkles" iconClass="text-system-yellow" titel="Besondere Momente"
               zusatz={`${besondereMomente.length}`}>
          <div className="space-y-2">
            {besondereMomente.map((a) => (
              <div key={a.id} className="flex items-start gap-2.5">
                <Icon name={a.icon} size={15} strokeWidth={2.2}
                      className={`${a.iconClass} mt-0.5 flex-shrink-0`} />
                <div className="min-w-0">
                  <span className="text-sm font-medium text-text-primary">{a.title}</span>
                  {a.context && (
                    <span className="text-caption1 text-text-secondary"> — {a.context}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Karte>
      )}
            </>
          )}
        </>
      )}
    </div>
  );
}
