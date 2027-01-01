import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import { addTeam, fmtSterne } from '../../../utils/fc26Catalog';
import { SterneWahl } from './Sterne';

/**
 * Neues Team anlegen. Ein Formular für Duell, Sammlung und Verwaltung.
 *
 * Zugeklappt nur ein Knopf. `name` ist der Text aus dem Suchfeld: wer nach
 * einem Team gesucht hat, soll es nicht noch einmal tippen. `onOffen` meldet
 * Auf- und Zuklappen, damit drumherum Platz gemacht werden kann.
 */
export default function TeamAnlegen({ name = '', katalog, onAngelegt, onOffen }) {
  const [offen, setzeOffen] = useState(false);
  const setOffen = (an) => { setzeOffen(an); onOffen?.(an); };
  const [text, setText] = useState(name);
  const [sterne, setSterne] = useState(3);
  const [frauen, setFrauen] = useState(false);
  const [national, setNational] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => { setText(name); }, [name]);

  const sauber = text.trim();
  const schonDa = katalog.find((t) => t.name.toLowerCase() === sauber.toLowerCase());

  const anlegen = async () => {
    setLaeuft(true);
    const { ok, team } = await addTeam({ name: sauber, rating: national ? null : sterne, women: frauen, national });
    setLaeuft(false);
    setOffen(false);
    setFrauen(false);
    setNational(false);
    setText('');
    if (ok) toast.success(`${team.name} angelegt${national ? '' : ` · ${fmtSterne(sterne)}★`}`);
    else toast.error(`${team.name} vorerst nur auf diesem Gerät. Wird nachgereicht, sobald die Datenbank antwortet.`, { duration: 6000 });
    onAngelegt?.(team);
  };

  if (!offen) {
    return (
      <button type="button" onClick={() => setOffen(true)}
        className="w-full min-h-[2.75rem] px-3 rounded-xl bg-system-blue/10 text-system-blue text-sm font-semibold inline-flex items-center justify-center gap-2 min-w-0">
        <Icon name="plus" size={16} strokeWidth={2.4} className="flex-shrink-0" />
        <span className="truncate">{name.trim() && !schonDa ? `„${name.trim()}“ neu anlegen` : 'Neues Team anlegen'}</span>
      </button>
    );
  }

  const schalter = (an, setze, label) => (
    <button type="button" onClick={() => setze(!an)} aria-pressed={an}
      className={`btn-compact flex-1 min-h-[2.5rem] rounded-lg text-sm font-medium ${an ? 'bg-system-blue text-white' : 'bg-bg-tertiary text-text-secondary'}`}>
      {label}
    </button>
  );

  return (
    <div className="modern-card p-3 space-y-3" data-team-anlegen>
      <div className="flex items-center justify-between">
        <span className="karten-titel">Neues Team</span>
        <button type="button" onClick={() => setOffen(false)} className="btn-compact min-h-[2.25rem] px-2 text-sm text-text-tertiary">Abbrechen</button>
      </div>
      <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Name des neuen Teams"
        placeholder="Name des Teams" autoComplete="off" className="form-input" />
      {!national && <SterneWahl wert={sterne} onWahl={setSterne} />}
      <div className="flex gap-1.5">
        {schalter(frauen, setFrauen, 'Frauenteam')}
        {schalter(national, setNational, 'Nationalteam')}
      </div>
      {schonDa && <p className="text-footnote text-system-orange">{schonDa.name} gibt es schon.</p>}
      <button type="button" onClick={anlegen} disabled={!sauber || !!schonDa || laeuft} className="btn-primary w-full disabled:opacity-50">
        {laeuft ? 'Wird angelegt …' : `Anlegen${national ? '' : ` · ${fmtSterne(sterne)}★`}`}
      </button>
    </div>
  );
}
