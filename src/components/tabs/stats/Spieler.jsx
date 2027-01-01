import { getTeamDisplay, getTeamShort } from '../../../constants/teams';
import { toreJeSeite } from '../../../utils/spielerBilanz';
import { abschnitte, kaderSpiele, wechselVon } from '../../../utils/spielerWechsel';
import Icon from '../../icons/Icon';
import Kraefteverhaeltnis from '../../Kraefteverhaeltnis';
import { dez } from './formate';

export default function Spieler({ stats, playerStats, bans, alleSpielerZeigen, filteredMatches, wechsel, setAlleSpielerZeigen }) {
  return (
    <div className="modern-card">
      <h3 className="karten-titel mb-4 inline-flex items-center gap-2"><Icon name="chart" size={18} strokeWidth={2.2} />Spielerstatistiken</h3>

      {/* Wie viel von dem, was hier steht, ist ueberhaupt belegt?
          "Trifft in" und "Bestes Spiel" kommen aus den Torschuetzenlisten der
          Spiele. Fehlen die in vielen Spielen, sind die Zahlen zu niedrig —
          und ohne diesen Hinweis sieht das nach einem Fehler aus statt nach
          einer Luecke in der Erfassung. */}
      {(() => {
        const d = stats.torschuetzenDeckung();
        if (d.mitToren === 0 || d.ohneListe === 0) return null;
        return (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-system-orange/10">
            <Icon name="warning" size={16} strokeWidth={2.2}
                  className="text-system-orange flex-shrink-0 mt-0.5" />
            <p className="text-caption1 text-text-secondary">
              In <span className="num-tabular font-semibold text-text-primary">{d.ohneListe}</span> von{' '}
              <span className="num-tabular">{d.mitToren}</span> Spielen mit Toren sind keine Torschützen
              eingetragen. {'„Trifft in“'}, {'„Bestes Spiel“'} und die Chips
              {' '}{'„ohne Spiel“'} beziehen sich nur auf die übrigen{' '}
              {dez(d.anteil * 100, 0)} %.
            </p>
          </div>
        );
      })()}
      
      {/* Statistics Summary */}
      <div className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="text-center p-3 bg-bg-secondary rounded-lg">
          <div className="text-xl font-bold text-system-green">
            {playerStats.filter(p => p.goals > 0).length}
          </div>
          <div className="text-sm text-text-secondary">Aktive Torschützen</div>
        </div>
        <div className="text-center p-3 bg-bg-secondary rounded-lg">
          <div className="text-xl font-bold text-system-blue">
            {playerStats.reduce((sum, p) => sum + p.goals, 0)}
          </div>
          {/* Bewusst anders benannt als "Tore insgesamt" in der Uebersicht:
              dort zaehlen die Spieltore, hier die Summe der Spielerkonten.
              Beides geht auseinander, sobald Eigentore im Spiel sind — die
              haengen an keinem Spieler. Gleicher Name fuer zwei Zahlen war
              die Vorlage fuer Missverstaendnisse. */}
          <div className="text-sm text-text-secondary">Tore der Spieler</div>
        </div>
        <div className="text-center p-3 bg-bg-secondary rounded-lg">
          <div className="text-xl font-bold text-system-orange">
            {playerStats.filter(p => p.sdsCount > 0).length}
          </div>
          <div className="text-sm text-text-secondary">SdS Träger</div>
        </div>
        {/* Anzahl und Laenge zusammen in EINER Kachel: als fuenfte Kachel
            blieb in der zweispaltigen Handy-Ansicht eine halbe Zeile uebrig,
            und beide Zahlen beschreiben ohnehin dieselbe Sache. */}
        <div className="text-center p-3 bg-bg-secondary rounded-lg">
          <div className="text-xl font-bold text-system-red num-tabular">
            {playerStats.reduce((sum, p) => sum + p.totalBans, 0)}
          </div>
          <div className="text-sm text-text-secondary">Sperren</div>
          <div className="text-caption2 text-text-tertiary num-tabular">
            ⌀ {(() => {
              const spiele = bans?.reduce((s, b) => s + (b.totalgames || 0), 0) || 0;
              return bans?.length ? (spiele / bans.length).toFixed(1).replace('.', ',') : '0,0';
            })()} Spiele
          </div>
        </div>
      </div>

      {/* Hier stand eine Tabelle mit neun Spalten. Auf dem Handy war sie
          565 px breit in einem 343 px schmalen Fenster — man musste fuer jede
          Zahl seitlich scrollen, und die Kopfzeile war dabei weg. Jetzt eine
          Karte je Spieler: die vier Kennzahlen, die man wirklich vergleicht, in
          einer Reihe; SdS und Sperren nur, wenn es sie gibt. Auf breiten
          Schirmen stehen zwei Karten nebeneinander. */}
      {/* NICHT ALLE SPIELER AUF EINMAL.
          Hier stand `playerStats.map(...)` ohne Grenze — eine Karte je
          Spieler. Im Demo sind das sechs, mit einem echten Kader über zwanzig,
          und die Ansicht wächst mit jedem Zugang weiter. Die Liste ist nach
          Toren sortiert; wer oben steht, ist die Aussage, der Rest ist
          Nachschlagen. Deshalb sechs und dann auf Tipp der Rest.

          Kein Ausschnitt ohne Hinweis: der Knopf nennt die Gesamtzahl, damit
          nicht der Eindruck entsteht, es gäbe nur diese sechs. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        {(alleSpielerZeigen ? playerStats : playerStats.slice(0, 6)).map((player, i) => (
          <div key={player.id} className="bg-bg-secondary rounded-xl p-3">
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-caption2 text-text-tertiary num-tabular w-5 flex-shrink-0">{i + 1}.</span>
              <span className="font-semibold text-text-primary truncate min-w-0 flex-1">{player.name}</span>
              {/* KURZFORM, NICHT DER VOLLE VEREINSNAME.
                  In dieser Zeile konkurrieren Rangnummer, Spielername und
                  Vereins-Chip. Mit „Dynamo Dresden" im Chip blieben dem Namen
                  auf 320px 84px — gemessen brauchte „Leon Wagner" 102px, war
                  also abgeschnitten. In einer Spielerrangliste ist der Name
                  die Aussage und der Verein die Nebenangabe; die Chipfarbe
                  sagt die Seite ohnehin.

                  getTeamShort statt Namen zu kürzen: die Kurzform steht in
                  der Saisonkonfiguration (FC26: „Dynamo", „S04") und stimmt
                  damit auch nach einem Vereinswechsel zwischen Saisons. */}
              <span className={`chip chip-sm flex-shrink-0 ${
                player.team === 'AEK' ? 'chip-blue'
                  : player.team === 'Ehemalige' ? 'chip-gray'
                  : 'chip-red'
              }`}>
                {getTeamShort(player.team)}
              </span>
            </div>

            {/* AUF SCHMALEN SCHIRMEN ZWEI MAL ZWEI, NICHT VIER IN EINER REIHE.
                Vier Spalten lassen auf 320px je ~60px übrig. Gemessen
                brauchten „Bestes Spiel" 64px und „Wert (Mio €)" 65px — beide
                waren mit `truncate` um 4 bzw. 5px beschnitten, es stand also
                „Bestes Spie…" da. Die Labels zu kürzen hätte die Aussage
                gekostet (die Einheit „Mio €" steht hier bewusst im Label,
                weil sie sonst den Betrag abschnitt). Ab sm bleibt es eine
                Reihe. */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-center">
              {[
                // "⌀/Spiel" und "Spiele" standen hier und waren beide
                // erfunden — siehe countMatchesWithGoal. Ersetzt durch zwei
                // Zahlen, die in den Spielen wirklich stehen.
                ['Tore', player.goals],
                ['Trifft in', player.trefferSpiele],
                ['Bestes Spiel', player.bestesSpiel],
                // Einheit ins Label: "18,3 Mio €" braucht 75px, die Kachel
                // hat auf 375px deren 67 — der Betrag war abgeschnitten.
                ['Wert (Mio €)', dez(player.value, 1)],
              ].map(([label, wert]) => (
                <div key={label} className="min-w-0">
                  <div className="stat-display text-[0.9375rem] text-text-primary truncate">{wert}</div>
                  <div className="text-caption2 text-text-tertiary truncate">{label}</div>
                </div>
              ))}
            </div>

            {/* Fuer wen hat er getroffen?
                Nur wenn er fuer BEIDE Seiten getroffen hat — sonst ist die
                Aufteilung dieselbe Zahl wie oben, nur breiter. Genau bei den
                Wechslern ist sie dafuer die interessantere: die Gesamtzahl
                verraet nicht, dass sieben davon fuer die andere Seite fielen.
                Die Quelle sind die Torschuetzenlisten der Spiele, nicht
                players.team — deshalb stimmt es auch nach einem Wechsel. */}
            {(() => {
              const j = toreJeSeite(filteredMatches || [], player.name);
              if (j.AEK.tore === 0 || j.Real.tore === 0) return null;
              return (
                <div className="mt-2 pt-2 border-t border-border-light">
                  <Kraefteverhaeltnis
                    klein label="Tore für wen" zusatz="aus den Torschützenlisten"
                    aek={j.AEK.tore} real={j.Real.tore}
                    aekName={getTeamDisplay('AEK')} realName={getTeamDisplay('Real')} />
                </div>
              );
            })()}

            {/* Bei wem stand er dabei im Kader?
                Das ist die Zahl, die der Wechsel-Verlauf ueberhaupt erst
                moeglich macht — vorher wusste niemand, wer wann bei wem war.
                Sie zaehlt deshalb erst ab dem Stichtag und nicht ab jeher.

                Nur fuer Menschen, die wirklich gewechselt sind: wer immer bei
                derselben Seite stand, bekaeme hier "alle Spiele : 0" — eine
                geteilte Flaeche, die gar nichts teilt. */}
            {(() => {
              const meine = wechselVon(wechsel, player.name);
              if (abschnitte(meine).length < 2) return null;
              const k = kaderSpiele(meine, filteredMatches || []);
              if (k.AEK + k.Real === 0) return null;
              const seit = k.ab
                ? new Date(k.ab).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
                : null;
              return (
                <div className="mt-2 pt-2 border-t border-border-light">
                  <Kraefteverhaeltnis
                    klein label="Spiele im Kader"
                    zusatz={seit ? `seit ${seit} erfasst` : undefined}
                    aek={k.AEK} real={k.Real}
                    aekName={getTeamDisplay('AEK')} realName={getTeamDisplay('Real')} />
                </div>
              );
            })()}

            {(player.sdsCount > 0 || player.totalBans > 0 || player.ohneZuordnung > 0) && (
              <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-border-light">
                {player.ohneZuordnung > 0 && (
                  <span className="chip chip-sm chip-gray"
                        title="Tore aus der Spielerspalte, die in keiner Torschützenliste stehen — meist aus importierten Altsaisons.">
                    {player.ohneZuordnung} ohne Spiel
                  </span>
                )}
                {player.sdsCount > 0 && (
                  <span className="chip chip-sm chip-yellow">
                    {player.sdsCount}× SdS{player.sdsPercentage != null ? ` · ${dez(player.sdsPercentage, 1)} %` : ''}
                  </span>
                )}
                {player.totalBans > 0 && (
                  <span className={`chip chip-sm ${player.totalBans <= 2 ? 'chip-orange' : 'chip-red'}`}>
                    {player.totalBans} {player.totalBans === 1 ? 'Sperre' : 'Sperren'}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {playerStats.length > 6 && (
        <button type="button" onClick={() => setAlleSpielerZeigen((a) => !a)}
                className="btn-compact w-full mt-2 py-2 rounded-xl panel-gray text-footnote font-semibold text-text-secondary">
          {alleSpielerZeigen
            ? 'Weniger zeigen'
            : `Alle ${playerStats.length} Spieler zeigen`}
        </button>
      )}

      {/* Player Insights */}
      {/* Zwei Karten, nicht drei: hier stand zusaetzlich "Bestes
          Einzelspiel" — dieselbe Zahl, die die Uebersicht schon als "Beste
          Einzelleistung" zeigt. (Davor stand dort "Effizienz-Spitze", die
          durch einen erfundenen Nenner geteilt hat.) */}
      <div className="mt-6 grid md:grid-cols-2 gap-4">
        <div className="p-4 bg-system-yellow/10 rounded-lg border border-system-yellow/20">
          <h4 className="karten-titel text-system-orange mb-2 inline-flex items-center gap-2"><Icon name="star" size={16} strokeWidth={2.2} />SdS-König</h4>
          {(() => {
            // Nach ANZAHL sortieren, nicht nach Quote: die Quote ist nicht in
            // jedem Umfang berechenbar, und parseFloat(null) haette die
            // Sortierung still auf NaN laufen lassen.
            const mostSds = playerStats
              .filter(p => p.sdsCount > 0)
              .sort((a, b) => b.sdsCount - a.sdsCount)[0];
            
            return mostSds ? (
              <div>
                <div className="font-medium text-system-orange">{mostSds.name}</div>
                <div className="text-sm text-system-orange">
                  {mostSds.sdsCount}× Spieler des Spiels
                  {mostSds.sdsPercentage != null ? ` · ${dez(mostSds.sdsPercentage, 1)} % der Spiele` : ''}
                </div>
              </div>
            ) : (
              <div className="text-text-tertiary">Noch keine SdS vergeben</div>
            );
          })()}
        </div>

        <div className="p-4 bg-system-red/10 rounded-lg border border-system-red/20">
          <h4 className="karten-titel text-system-red mb-2 inline-flex items-center gap-2"><Icon name="ban" size={16} strokeWidth={2.2} />Disziplin-Problem</h4>
          {(() => {
            const mostBans = playerStats
              .filter(p => p.totalBans > 0)
              .sort((a, b) => b.totalBans - a.totalBans)[0];
            
            return mostBans ? (
              <div>
                <div className="font-medium text-system-red">{mostBans.name}</div>
                <div className="text-sm text-system-red">
                  {mostBans.totalBans} Sperren (Score: {mostBans.disciplinaryScore})
                </div>
              </div>
            ) : (
              <div className="text-text-tertiary">Keine Sperren verzeichnet</div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
