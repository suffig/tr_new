import Verlaufsgrafik from '../../Verlaufsgrafik';

/**
 * Tore über die Zeit — das eine Diagramm, das hier uebrig bleibt.
 *
 * Es standen vier: eine Linie (Tore je Monat), eine Flaeche (Tore der
 * letzten zwoelf Monate) — also zweimal dieselben Zahlen —, ein Ring mit
 * der Siegverteilung, die inzwischen auf der Startseite, im Duell und drei
 * Zeilen weiter oben als geteilte Flaeche steht, und die zehn besten
 * Torschuetzen, die in der Ansicht "Spieler" ihren Platz haben.
 *
 * Dazu zwei Karten, die nichts ueber die Daten sagten: eine Ueberschrift
 * "Dynamische D3.js-Charts fuer detaillierte Datenanalyse" und darunter eine
 * Erklaerung, was ein Liniendiagramm ist. Beides ist weg.
 */
export default function ToreUeberZeit({ filteredMatches }) {
  const proMonat = (() => {
    const gesammelt = {};
    for (const m of filteredMatches || []) {
      const d = new Date(m.date);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!gesammelt[key]) {
        gesammelt[key] = {
          key, label: d.toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }),
          aek: 0, real: 0,
        };
      }
      gesammelt[key].aek += m.goalsa || 0;
      gesammelt[key].real += m.goalsb || 0;
    }
    return Object.values(gesammelt).sort((a, b) => a.key.localeCompare(b.key));
  })();

  if (proMonat.length < 2) return null;

  return (
    <div className="modern-card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <span className="karten-titel">Tore über die Zeit</span>
        <span className="text-caption2 text-text-tertiary">
          {Math.min(proMonat.length, 12)} Monate
        </span>
      </div>
      {/* Zwei Linien auf EINER Skala — nur so lassen sie sich vergleichen.
          Keine Punktbeschriftung: bei zwei Reihen waeren das doppelt so
          viele Zahlen, und die Grafik soll den Verlauf zeigen, nicht eine
          Tabelle ersetzen. Die Werte kommen beim Antippen. */}
      <Verlaufsgrafik
        punkte={proMonat.slice(-12).map((m) => ({ label: m.label, wert: m.aek }))}
        farbe="var(--system-blue)"
        hoehe={190}
        formatWert={(n) => `${n} ${n === 1 ? 'Tor' : 'Tore'}`}
        zweite={{
          punkte: proMonat.slice(-12).map((m) => ({ label: m.label, wert: m.real })),
          farbe: 'var(--system-red)',
          name: 'Philip',
          nameErste: 'Alexander',
        }}
      />
    </div>
  );
}
