import { dez } from '../../../../utils/zahlen';
import TeamLogo from '../../../TeamLogo';
import { TRINKER } from './gemeinsam';
import PromilleKurve from './PromilleKurve';

export default function Trinkerkarten({
  calculateBloodAlcohol, beerConsumption, shotConsumption, managers, drinkingStartTime,
  calculateSoberTime, addBeer, addShot,
}) {
  return (
    <div className="space-y-3">
      {TRINKER.map((t) => {
        const bak = calculateBloodAlcohol(
          beerConsumption[t.key], shotConsumption[t.key],
          { weight: managers[t.team].weight, gender: 'male' }, drinkingStartTime
        );
        const nuechtern = drinkingStartTime
          ? calculateSoberTime(beerConsumption[t.key], shotConsumption[t.key],
              { weight: managers[t.team].weight, gender: 'male' }, drinkingStartTime)
          : null;
        return (
          <div key={t.key} className="modern-card">
            <div className="flex items-center gap-2 mb-3">
              <TeamLogo team={t.team} size="sm" />
              <span className={`font-semibold truncate ${t.farbe}`}>{managers[t.team].name}</span>
              <span className="ml-auto text-caption2 text-text-tertiary num-tabular flex-shrink-0">
                {managers[t.team].weight} kg
              </span>
            </div>

            {/* Eintragen */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Bier', unter: '0,5 l', tun: () => addBeer(t.key) },
                { label: 'Shot', unter: '20 %', tun: () => addShot(t.key, 20) },
                { label: 'Shot', unter: '40 %', tun: () => addShot(t.key, 40) },
              ].map((k, i) => (
                <button key={i} onClick={k.tun}
                        className={`py-2.5 rounded-xl font-semibold text-sm transition-transform active:scale-95 ${t.knopf}`}>
                  <span className="block leading-tight">+ {k.label}</span>
                  <span className="block text-caption2 font-normal opacity-80">{k.unter}</span>
                </button>
              ))}
            </div>

            {/* Stand */}
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                ['Biere', beerConsumption[t.key]],
                ['Shots 20 %', shotConsumption[t.key].shots20],
                ['Shots 40 %', shotConsumption[t.key].shots40],
              ].map(([label, wert]) => (
                <div key={label} className="panel-gray rounded-xl py-2 text-center">
                  <div className="stat-display text-[17px] num-tabular text-text-primary leading-none">{wert}</div>
                  <div className="text-caption2 text-text-tertiary mt-0.5">{label}</div>
                </div>
              ))}
            </div>

            {/* Promille. Vorher lag der Wert auf `bg-system-blue` — der
                vollen Farbe statt einer Tint-Stufe — und der Text
                darauf war ebenfalls text-system-blue: blau auf blau,
                also unlesbar. */}
            <div className="mt-3 pt-3 border-t border-border-light">
              <div className="flex items-baseline gap-2">
                {/* dez(): toFixed liefert "0.00" mit Punkt — die einzige
                    Stelle der App, an der eine Zahl englisch stand. */}
                <span className="stat-display text-2xl num-tabular text-text-primary">{dez(parseFloat(bak), 2)} ‰</span>
                <span className="text-caption2 text-text-tertiary">Blutalkohol (Widmark)</span>
              </div>
              <PromilleKurve bac={bak} />
              {nuechtern && nuechtern > new Date() && (
                <div className="mt-2 text-caption1 text-text-secondary">
                  Wieder nüchtern gegen{' '}
                  <span className="num-tabular text-text-primary font-semibold">
                    {nuechtern.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {' '}({Math.ceil((nuechtern - new Date()) / 3600000)} h)
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
