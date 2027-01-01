import { gutschriftFuer } from '../../../../utils/sterneCounter';
import { dezKurz } from '../../../../utils/zahlen';
import Icon from '../../../icons/Icon';
import Kraefteverhaeltnis from '../../../Kraefteverhaeltnis';
import { SEITEN } from './gemeinsam';
import SterneAnzeige from './SterneAnzeige';

export default function Sternestand({ fuehrt, managers, abstand, sterneData, setSterneInput, sterneInput, starOptions, addSterne, gewaehlt }) {
  return (
    <div className="modern-card">
      <div className="flex items-center gap-2">
        <Icon name="starFilled" size={18} strokeWidth={0} className="text-system-yellow" />
        <span className={`text-callout font-bold ${fuehrt ? fuehrt.text : 'text-text-secondary'}`}>
          {fuehrt
            ? `${managers[fuehrt.team].name} führt mit ${dezKurz(Math.abs(abstand))}`
            : 'Gleichstand'}
        </span>
      </div>
      <Kraefteverhaeltnis
        label="Sterne gesamt"
        aek={sterneData.alex} real={sterneData.philip}
        anzeige={(n) => dezKurz(n)}
        aekName={managers.aek.name} realName={managers.real.name} />

      {/* Eintragen: Wer, wie stark, fertig — ohne zu scrollen. */}
      <div className="mt-2 pt-4 border-t border-border-light">
        <div className="grid grid-cols-2 gap-2 mb-2.5">
          {SEITEN.map((s) => (
            <button key={s.key}
              onClick={() => setSterneInput((p) => ({ ...p, person: s.key }))}
              aria-pressed={sterneInput.person === s.key}
              className={`py-2.5 rounded-xl font-semibold text-footnote transition-all active:scale-95 border ${
                sterneInput.person === s.key ? `${s.voll} text-white border-transparent` : `${s.zart} ${s.text}`}`}>
              {managers[s.team].name}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mb-1.5">
          <span className="section-label">Stärke des Teams</span>
          <span className="flex gap-0.5 text-base leading-none" aria-hidden="true"><SterneAnzeige value={sterneInput.stars} maxStars={5} /></span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 mb-3">
          {starOptions.map((s) => (
            <button key={s}
              onClick={() => setSterneInput((p) => ({ ...p, stars: s }))}
              aria-pressed={sterneInput.stars === s}
              className={`btn-compact h-11 rounded-lg text-footnote font-bold num-tabular transition-all active:scale-95 ${
                sterneInput.stars === s ? 'bg-system-yellow text-black' : 'bg-bg-tertiary text-text-secondary'}`}>
              {dezKurz(s)}
            </button>
          ))}
        </div>

        <button onClick={addSterne}
          className={`w-full py-3.5 rounded-xl font-bold text-callout text-white active:scale-[0.98] transition-transform ${gewaehlt.voll}`}>
          +{dezKurz(gutschriftFuer(sterneInput.stars))} für {managers[gewaehlt.team].name}
        </button>
        <p className="text-caption2 text-text-tertiary text-center mt-2">
          Gutschrift = 6 − Stärke: schwächere Teams bringen mehr.
        </p>
      </div>
    </div>
  );
}
