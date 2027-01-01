import { useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import { removeTeam } from '../../../utils/fc26Catalog';
import { loadPulls, removeTeamPulls } from '../../../utils/teamCollection';
import { useKatalog } from '../../../hooks/useKatalog';
import TeamAnlegen from '../teams/TeamAnlegen';
import { Sterne, SterneWahl, speichereSterne } from '../teams/Sterne';

const HOECHSTENS = 60;

/** Alle Teams fürs Duell. Antippen klappt Sterne und Entfernen auf. */
export default function DuellTeamsTab() {
  const katalog = useKatalog();
  const [suche, setSuche] = useState('');
  const [offen, setOffen] = useState(null);
  const q = suche.trim().toLowerCase();
  const treffer = q ? katalog.filter((t) => t.name.toLowerCase().includes(q)) : katalog;

  // Team samt Ziehungen: sonst zaehlen sie weiter mit, ohne Team dahinter.
  const entfernen = (name) => {
    const ziehungen = loadPulls();
    const n = ziehungen.filter((e) => e.team === name).length;
    if (!window.confirm(n
      ? `${name} entfernen?\n\nDazu werden ${n} erfasste ${n === 1 ? 'Ziehung' : 'Ziehungen'} beider Personen gelöscht. Das lässt sich nicht rückgängig machen.`
      : `${name} entfernen?`)) return;
    if (n) removeTeamPulls(ziehungen, name);
    removeTeam(name);
    setOffen(null);
    toast.success(`${name} entfernt`);
  };

  return (
    <div className="p-4 pb-24 mobile-safe-bottom space-y-3">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"><Icon name="search" size={18} strokeWidth={2} /></span>
        <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Team suchen" aria-label="Team suchen" className="form-input !pl-11" />
      </div>
      <TeamAnlegen name={suche} katalog={katalog} onAngelegt={(t) => { setSuche(t.name); setOffen(null); }} />
      {treffer.length > 0 && (
        <div className="modern-card p-0 overflow-hidden divide-y divide-separator">
          {treffer.slice(0, HOECHSTENS).map((t) => (
            <div key={t.name}>
              <button type="button" onClick={() => setOffen(offen === t.name ? null : t.name)} aria-expanded={offen === t.name}
                      className="w-full min-h-[3.5rem] px-4 py-2 flex items-center gap-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-text-primary break-words">{t.name}</span>
                  <Sterne rating={t.rating} national={t.national} />
                </span>
                <Icon name={offen === t.name ? 'chevronUp' : 'chevronDown'} size={16} strokeWidth={2.4} className="text-text-tertiary flex-shrink-0" />
              </button>
              {offen === t.name && (
                <div className="px-4 pb-3 space-y-2">
                  <SterneWahl wert={t.rating} ohne={t.national} onWahl={(r) => speichereSterne(t.name, r)} />
                  <button type="button" onClick={() => entfernen(t.name)} className="btn-compact w-full min-h-[2.5rem] text-sm font-semibold text-system-red">
                    Team entfernen
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="px-1 text-caption1 text-text-tertiary">
        {treffer.length} {treffer.length === 1 ? 'Team' : 'Teams'}
        {treffer.length > HOECHSTENS && `, die ersten ${HOECHSTENS} sind zu sehen. Für den Rest suchen.`}
      </p>
    </div>
  );
}
