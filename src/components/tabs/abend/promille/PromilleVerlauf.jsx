import { dez } from '../../../../utils/zahlen';
import { promille, zeitpunkte } from '../../../../utils/promille';
import Verlaufsgrafik from '../../../Verlaufsgrafik';

const uhr = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const wert = (n) => `${dez(n, 2)} ‰`;

/** Der Pegel der beiden über den Abend. */
export default function PromilleVerlauf({ ereignisse, managers, jetzt }) {
  const zeiten = zeitpunkte(ereignisse, jetzt);
  if (!zeiten.length) return null;
  const reihe = (person, team) => zeiten.map((t) => ({ label: uhr(t), wert: promille(ereignisse, person, managers[team].weight, t) }));
  const philip = reihe('philip', 'real');
  return (
    <div className="modern-card mt-3 p-4">
      <h3 className="text-footnote font-semibold text-text-muted mb-2">Verlauf</h3>
      <Verlaufsgrafik
        punkte={reihe('alexander', 'aek').map((p, i) => ({ ...p, zusatz: `${managers.real.name} ${wert(philip[i].wert)}` }))}
        farbe="var(--system-blue)" hoehe={170}
        formatWert={(n) => `${managers.aek.name} ${wert(n)}`}
        zweite={{ punkte: philip, farbe: 'var(--system-red)', name: managers.real.name, nameErste: managers.aek.name }}
      />
    </div>
  );
}
