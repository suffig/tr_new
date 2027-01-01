import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../icons/Icon';

const PROJEKT = 'https://supabase.com/dashboard/project/buduldeczjwnjvsckqat';

/**
 * Text für Supabase kopieren und die passende Seite öffnen. `lade` holt die
 * Datei vorab: das iPhone erlaubt Kopieren nur direkt auf einen Tipp hin.
 */
export default function Kopierschritt({ lade, ziel = '/sql/new', was = 'SQL', children }) {
  const [text, setText] = useState(null);
  useEffect(() => {
    let weg = false;
    lade().then((m) => { if (!weg) setText(m.default); }).catch(() => toast.error('Text nicht geladen. Bitte die Seite neu öffnen.'));
    return () => { weg = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(text); toast.success(`${was} kopiert`); } catch { toast.error('Kopieren hat nicht geklappt.'); }
  };
  return (
    <div className="space-y-2">
      <div className="text-footnote text-text-secondary">{children}</div>
      <div className="flex gap-2">
        <button type="button" onClick={kopieren} disabled={!text} className="btn-secondary flex-1 min-w-0 !px-2 !text-footnote whitespace-nowrap min-h-[2.75rem] inline-flex items-center justify-center gap-2 disabled:opacity-50">
          <Icon name="copy" size={16} strokeWidth={2.2} className="flex-shrink-0" />{was} kopieren
        </button>
        <a href={PROJEKT + ziel} target="_blank" rel="noreferrer" className="btn-secondary flex-1 min-w-0 !px-2 !text-footnote whitespace-nowrap min-h-[2.75rem] inline-flex items-center justify-center">
          Supabase öffnen
        </a>
      </div>
    </div>
  );
}
