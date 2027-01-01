import { useState } from 'react';
import Icon from './icons/Icon';
import { getTeamShort } from '../constants/teams';
import { spielstand, useLiveSpiel } from '../utils/liveSpiel';
import { hasStoredLiveMatch } from './admin/LiveMatchModal';

const schuetze = (name) => (String(name).startsWith('Eigentore_') ? 'Eigentor' : name);

/** Leiste unter dem Kopf: das Spiel, das gerade auf dem anderen Handy laeuft. */
export default function LiveKarte() {
  const live = useLiveSpiel();
  const [auf, setAuf] = useState(false);
  // Wer selbst eintippt, braucht die Leiste nicht.
  if (!live || hasStoredLiveMatch()) return null;

  const { AEK, Real, letztes } = spielstand(live);
  const karten = (gelb, rot) => [gelb && `${gelb}× Gelb`, rot && `${rot}× Rot`].filter(Boolean).join(', ');
  const spalte = (team, gelb, rot) => (
    <div className="flex-1 min-w-0">
      <p className={`font-semibold ${team === 'AEK' ? 'text-system-blue' : 'text-system-red'}`}>{getTeamShort(team)}</p>
      {(live.goals || []).filter((t) => t.team === team).map((t, i) => (
        <p key={i} className="truncate text-text-primary">{schuetze(t.player)}</p>
      ))}
      {(gelb > 0 || rot > 0) && <p className="text-text-tertiary">{karten(gelb, rot)}</p>}
    </div>
  );

  return (
    <div className="flex-shrink-0 border-b border-border-light bg-bg-secondary" data-live>
      <button type="button" onClick={() => setAuf((a) => !a)} aria-expanded={auf}
              className="w-full min-h-[2.75rem] px-4 py-2 flex items-center gap-3 text-left">
        <span className="w-2 h-2 rounded-full bg-system-red status-ping status-ping-rot flex-shrink-0" aria-hidden="true" />
        <span role="status" className="flex items-center gap-2 min-w-0 flex-1 text-footnote">
          <span className="sr-only">Live: </span>
          <span className="font-semibold text-system-blue truncate">{getTeamShort('AEK')}</span>
          <span key={`${AEK}:${Real}`} className="text-callout font-black num-tabular text-text-primary animate-mobile-slide-in">{AEK}:{Real}</span>
          <span className="font-semibold text-system-red truncate">{getTeamShort('Real')}</span>
          {letztes && !auf && <span className="text-caption2 text-text-tertiary truncate ml-auto">{schuetze(letztes.player)}</span>}
        </span>
        <Icon name={auf ? 'chevronUp' : 'chevronDown'} size={16} strokeWidth={2.4} className="text-text-tertiary flex-shrink-0" />
      </button>
      {auf && (
        <div className="px-4 pt-1.5 pb-3 flex gap-4 text-caption1 max-h-48 overflow-y-auto">
          {spalte('AEK', live.yellowa, live.reda)}
          {spalte('Real', live.yellowb, live.redb)}
        </div>
      )}
    </div>
  );
}
