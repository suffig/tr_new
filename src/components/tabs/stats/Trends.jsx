import { getTeamDisplay } from '../../../constants/teams';
import Icon from '../../icons/Icon';
import Kraefteverhaeltnis from '../../Kraefteverhaeltnis';
import VorsprungVerlauf from './VorsprungVerlauf';

export default function Trends({ filteredMatches }) {
  // Monatszahlen — jetzt als Zeilen, nicht als Karten.
  //
  // Hier stand je Monat eine bildschirmhohe Karte, in der dieselbe Zahl
  // dreimal auftauchte: Siege als Anzahl, als Prozentsatz und als Balken,
  // Tore als Summe, als Schnitt und darunter noch einmal als Gesamtsumme.
  // Bei einer Saison ueber sechs Monate war das sechsmal Scrollen fuer
  // Zahlen, die in eine Zeile passen.
  const monate = (() => {
    const gesammelt = {};
    for (const m of filteredMatches || []) {
      const d = new Date(m.date);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!gesammelt[key]) {
        gesammelt[key] = {
          key,
          name: d.toLocaleDateString('de-DE', { year: 'numeric', month: 'long' }),
          aekS: 0, realS: 0, remis: 0, aekT: 0, realT: 0, spiele: 0,
        };
      }
      const g = gesammelt[key];
      const a = m.goalsa || 0, b = m.goalsb || 0;
      g.aekT += a; g.realT += b; g.spiele++;
      if (a > b) g.aekS++; else if (b > a) g.realS++; else g.remis++;
    }
    return Object.values(gesammelt).sort((x, y) => y.key.localeCompare(x.key));
  })();

  if (!filteredMatches || filteredMatches.length === 0) {
    return (
      <div className="text-center py-8 text-text-muted">
        <div className="mb-2 text-system-blue"><Icon name="trendingUp" size={30} strokeWidth={1.8} /></div>
        <p>Keine Spiele für den Verlauf im gewählten Zeitraum</p>
      </div>
    );
  }

  const aekName = getTeamDisplay('AEK');
  const realName = getTeamDisplay('Real');

  return (
    <div className="space-y-4">
      <VorsprungVerlauf matches={filteredMatches} aekName={aekName} realName={realName} />

      <div className="modern-card p-4">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-footnote font-semibold text-text-muted">Monat für Monat</span>
          <span className="text-caption2 text-text-tertiary">neueste zuerst</span>
        </div>
        <div className="divide-y divide-border-light">
          {monate.map((m) => (
            <Kraefteverhaeltnis
              key={m.key} klein
              label={m.name}
              zusatz={`${m.spiele} ${m.spiele === 1 ? 'Spiel' : 'Spiele'}`
                + (m.remis > 0 ? ` · ${m.remis} Remis` : '')
                + ` · ${m.aekT}:${m.realT} Tore`}
              aek={m.aekS} real={m.realS}
              aekName={aekName} realName={realName} />
          ))}
        </div>
      </div>
    </div>
  );
}
