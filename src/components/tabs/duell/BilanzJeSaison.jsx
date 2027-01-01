import { istArchiv } from '../../../utils/laufendeSaison';
import { Karte } from './Karten';

export default function BilanzJeSaison({ alleBilanzen, nummern }) {
  return (
    <Karte icon="calendar" iconClass="text-system-blue" titel="Bilanz je Saison"
           zusatz={`${alleBilanzen.length} Saisons`}>
      <div className="space-y-2.5">
        {alleBilanzen.map((s) => {
          const tot = s.aekW + s.realW + s.draws || 1;
          return (
            <div key={s.version}>
              <div className="flex items-center justify-between text-[0.6875rem] mb-0.5">
                <span className="text-text-secondary font-medium flex items-center gap-1.5">
                  Saison {nummern.get(s.version) ?? '?'} · {s.version}
                  {/* Zwei verschiedene Aussagen: "Archiv" heisst
                      abgeschlossen, "gezaehlt" heisst aus einer
                      Strichliste statt aus Einzelspielen. FC25 ist
                      Archiv, aber nicht gezaehlt. */}
                  {istArchiv(s.version) && (
                    <span className="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded-full bg-bg-tertiary text-text-secondary">
                      Archiv
                    </span>
                  )}
                  {s.quelle === 'strichliste' && (
                    <span className="text-[0.625rem] font-semibold px-1.5 py-0.5 rounded-full bg-system-yellow/15 text-system-yellow">
                      gezählt
                    </span>
                  )}
                </span>
                {s.quelle === 'ohne' ? (
                  <span className="text-text-tertiary">keine Bilanz</span>
                ) : (
                  <span className="tabular-nums">
                    <span className="text-system-blue font-semibold">{s.aekW}</span>
                    <span className="text-text-tertiary"> · {s.draws} · </span>
                    <span className="text-system-red font-semibold">{s.realW}</span>
                  </span>
                )}
              </div>
              {s.quelle === 'ohne' ? (
                <p className="text-[0.625rem] text-text-tertiary">
                  Nur Tore, Auszeichnungen und Sperren überliefert — keine Ergebnisse.
                </p>
              ) : (
              <div className="h-2 rounded-full overflow-hidden bg-bg-tertiary flex">
                <div className="bg-system-blue h-full" style={{ width: `${(s.aekW / tot) * 100}%` }} />
                <div className="bg-text-tertiary/40 h-full" style={{ width: `${(s.draws / tot) * 100}%` }} />
                <div className="bg-system-red h-full" style={{ width: `${(s.realW / tot) * 100}%` }} />
              </div>
              )}
              {/* Tore, wo sie ueberliefert sind. FC15 hat gar keine
                  Bilanz, FC16 nur Siege — dort bleibt die Zeile leer,
                  statt eine 0:0 zu behaupten. */}
              {s.aekG != null && s.realG != null && (
                <div className="flex items-center justify-between text-[0.625rem] text-text-tertiary mt-0.5 num-tabular">
                  <span className="text-text-secondary">
                    <span className="text-system-blue">{s.aekG}</span>
                    {' : '}
                    <span className="text-system-red">{s.realG}</span>
                    {' Tore'}
                  </span>
                  <span className="text-text-secondary">Ø {((s.aekG + s.realG) / (s.spiele || tot)).toLocaleString('de-DE', { maximumFractionDigits: 1 })} pro Spiel</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Karte>
  );
}
