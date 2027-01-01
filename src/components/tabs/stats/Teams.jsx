import { getTeamDisplay } from '../../../constants/teams';
import Icon from '../../icons/Icon';
import Kraefteverhaeltnis from '../../Kraefteverhaeltnis';
import { dez } from './formate';

/**
 * Die Teams-Ansicht.
 *
 * Hier standen fuenf Karten mit zusammen ueber vierzig Zahlen, von denen die
 * meisten dieselbe Frage dreimal beantworteten:
 *
 * * "Siege" als Anzahl, dazu "Erfolgsquote AEK/Real" in Prozent und
 *   "Niederlagen", die definitionsgemaess die Siege des anderen sind.
 * * "Aktive Spieler" je Team und noch einmal als Summe zwei Karten weiter.
 * * Wie eng die Spiele sind, in drei verschiedenen Einteilungen: "Enge
 *   Spiele (<=1 Tor)" und "Deutliche Siege (>=3 Tore)" in einer Karte,
 *   "Torspektakel (5+ Tore)" und "Hoechste Tordifferenz" in einer zweiten,
 *   "1-Tor / 2-Tor / 3-4 Tore / 5+ Tore" in einer dritten.
 *
 * Und eine Zahl war schlicht falsch: "Laengste Serie: AEK (243 Siege)" nahm
 * Math.max(aekWins, realWins) — das sind die Gesamtsiege, nicht die Serie.
 * Die echte laengste Serie steht im Duell.
 *
 * Jetzt zwei Karten: wer steht wie da, und wie deutlich gehen die Spiele
 * aus. Die Verteilung wird aus filteredMatches frisch gerechnet, damit die
 * Klassen luecken- und ueberschneidungsfrei sind — vorher stammten sie aus
 * drei Feldern mit drei verschiedenen Definitionen.
 */
export default function Teams({ filteredMatches, totalMatches, aekWins, realWins, advancedStats, aekPlayers, realPlayers }) {
  const aekName = getTeamDisplay('AEK');
  const realName = getTeamDisplay('Real');
  const spiele = filteredMatches || [];

  const klassen = [
    { id: 'remis', label: 'Unentschieden', pruef: (d) => d === 0 },
    { id: 'eins', label: '1 Tor Unterschied', pruef: (d) => d === 1 },
    { id: 'zwei', label: '2 Tore', pruef: (d) => d === 2 },
    { id: 'drei', label: '3 bis 4 Tore', pruef: (d) => d >= 3 && d <= 4 },
    { id: 'fuenf', label: '5 Tore und mehr', pruef: (d) => d >= 5 },
  ].map((k) => ({ ...k, anzahl: 0 }));

  let beideTreffen = 0;
  for (const m of spiele) {
    const a = m.goalsa || 0, b = m.goalsb || 0;
    const treffer = klassen.find((k) => k.pruef(Math.abs(a - b)));
    if (treffer) treffer.anzahl++;
    if (a > 0 && b > 0) beideTreffen++;
  }
  const maxKlasse = Math.max(1, ...klassen.map((k) => k.anzahl));

  if (spiele.length === 0) {
    return (
      <div className="text-center py-8 text-text-muted">
        <div className="mb-2 text-system-blue"><Icon name="scale" size={30} strokeWidth={1.8} /></div>
        <p>Keine Spiele im gewählten Zeitraum</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="modern-card p-4">
        <div className="text-footnote font-semibold text-text-muted mb-1">Die beiden Seiten</div>
        <div className="divide-y divide-border-light">
          <Kraefteverhaeltnis
            label="Siege"
            zusatz={`${totalMatches} Spiele`
              + (klassen[0].anzahl ? ` · ${klassen[0].anzahl} Remis` : '')}
            aek={aekWins} real={realWins}
            aekName={aekName} realName={realName} />
          {/* "Ohne Gegentor", nicht "Zu-Null-Siege": cleanSheets zaehlt
              Spiele ohne Gegentor, beim 0:0 also fuer beide Seiten. Ein
              Etikett mit "gewonnen" wuerde etwas anderes behaupten, als die
              Zahl misst. Die Zu-Null-SIEGE stehen im Duell. */}
          <Kraefteverhaeltnis
            label="Ohne Gegentor" zusatz="Remis eingerechnet"
            aek={advancedStats.cleanSheets.aek} real={advancedStats.cleanSheets.real}
            aekName={aekName} realName={realName} />
          <Kraefteverhaeltnis
            label="Tore je Spiel"
            aek={advancedStats.goalEfficiency.aekAvg} real={advancedStats.goalEfficiency.realAvg}
            anzeige={(n) => dez(n, 1)}
            aekName={aekName} realName={realName} />
          <Kraefteverhaeltnis
            label="Kader" zusatz="aktive Spieler"
            aek={aekPlayers.length} real={realPlayers.length}
            aekName={aekName} realName={realName} />
        </div>
      </div>

      {/* Wie deutlich es ausgeht — eine Verteilung statt drei Einteilungen.
          Die Balken sind am haeufigsten Fall ausgerichtet, nicht an der
          Gesamtzahl: sonst waeren bei 903 Spielen alle fuenf Balken kurz
          und untereinander nicht zu unterscheiden. */}
      <div className="modern-card p-4">
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <span className="text-footnote font-semibold text-text-muted">Wie deutlich es ausgeht</span>
          <span className="text-caption2 text-text-tertiary">{spiele.length} Spiele</span>
        </div>
        <div className="space-y-2">
          {klassen.map((k) => (
            <div key={k.id}>
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-caption2 text-text-secondary truncate flex-1">{k.label}</span>
                <span className="text-caption2 num-tabular text-text-primary font-semibold">{k.anzahl}</span>
                <span className="text-caption2 num-tabular text-text-tertiary w-10 text-right">
                  {dez((k.anzahl / spiele.length) * 100, 0)} %
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                <div className={`h-full rounded-full ${
                  k.id === 'remis' ? 'bg-border-strong' : 'bg-system-blue'}`}
                     style={{ width: `${(k.anzahl / maxKlasse) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 pt-3 border-t border-border-light grid grid-cols-2 gap-3">
          <div>
            <div className="stat-display text-[1.0625rem] num-tabular text-text-primary">{beideTreffen}</div>
            <div className="text-caption2 text-text-tertiary">
              Beide treffen · {dez((beideTreffen / spiele.length) * 100, 0)} % der Spiele
            </div>
          </div>
          <div>
            <div className="stat-display text-[1.0625rem] num-tabular text-text-primary">
              {advancedStats.highestScoringMatch}
            </div>
            <div className="text-caption2 text-text-tertiary">Tore im torreichsten Spiel</div>
          </div>
        </div>
      </div>
    </div>
  );
}
