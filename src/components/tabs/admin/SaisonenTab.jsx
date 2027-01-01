import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import TeamLogo from '../../TeamLogo';
import Dialog, { Feld, Speichern } from '../../admin/Dialog';
import { WAPPEN } from '../../../constants/wappenKatalog';
import { supabaseDb } from '../../../utils/supabase';
import {
  getAvailableFifaVersions, getCurrentFifaVersion, removeCustomFifaVersion, setCurrentFifaVersion,
} from '../../../utils/fifaVersionManager';
import { getVersionTeams, setVersionTeams } from '../../../utils/versionTeamManager';
import { deleteVersionFromDB, K_AKTIV, pushTeamsToDB, setActiveVersionInDB } from '../../../utils/fifaVersionsSync';
import { legeSaisonAn, naechsteVersionsId } from '../../../utils/saisonAnlegen';

const SEITEN = [
  { key: 'AEK', wer: 'Blau', farbe: 'text-system-blue', punkt: 'bg-system-blue' },
  { key: 'Real', wer: 'Rot', farbe: 'text-system-red', punkt: 'bg-system-red' },
];
const MAX_BILD = 1024 * 1024;
const nummer = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
const laufende = () => { try { return localStorage.getItem(K_AKTIV) || getCurrentFifaVersion(); } catch { return getCurrentFifaVersion(); } };
const kopie = (version) => JSON.parse(JSON.stringify(getVersionTeams(version)));

/** Name, Kürzel und Wappen der beiden Vereine. */
function VereinFelder({ teams, onChange }) {
  const setze = (key, neu) => onChange({ ...teams, [key]: { ...teams[key], ...neu } });
  const bild = (key, datei) => {
    if (!datei) return;
    if (!datei.type.startsWith('image/')) { toast.error('Das ist kein Bild.'); return; }
    if (datei.size > MAX_BILD) { toast.error('Das Bild ist größer als 1 MB.'); return; }
    const leser = new FileReader();
    // Ein Katalog-Wappen hat in TeamLogo Vorrang, also muss es weichen.
    leser.onload = () => setze(key, { customIcon: leser.result, wappen: null });
    leser.readAsDataURL(datei);
  };
  return SEITEN.map(({ key, wer, farbe, punkt }) => {
    const t = teams[key] || {};
    return (
      <fieldset key={key} className="space-y-3">
        <legend className={`karten-titel inline-flex items-center gap-2 mb-2 ${farbe}`}>
          <span className={`w-2.5 h-2.5 rounded-full ${punkt}`} />{wer}
        </legend>
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <Feld label="Verein">
            <input value={t.label || ''} onChange={(e) => setze(key, { label: e.target.value })} className="form-input" required />
          </Feld>
          <Feld label="Kürzel">
            <input value={t.short || ''} onChange={(e) => setze(key, { short: e.target.value })} className="form-input" maxLength={10} />
          </Feld>
        </div>
        <Feld label="Wappen">
          <select value={t.wappen || ''} onChange={(e) => setze(key, { wappen: e.target.value || null })} className="form-input">
            <option value="">{t.customIcon ? 'Eigenes Bild' : 'Ohne'}</option>
            {WAPPEN.map((w) => <option key={w.slug} value={w.slug}>{w.name}</option>)}
          </select>
        </Feld>
        <label className="inline-flex items-center min-h-[2.5rem] text-sm font-semibold text-system-blue cursor-pointer">
          Eigenes Bild wählen
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => bild(key, e.target.files?.[0])} />
        </label>
      </fieldset>
    );
  });
}

function NeueSaison({ onClose }) {
  const [id, setId] = useState(naechsteVersionsId);
  const [name, setName] = useState('');
  const [teams, setTeams] = useState(() => kopie(getCurrentFifaVersion()));
  const [aktiv, setAktiv] = useState(true);
  const [laeuft, setLaeuft] = useState(false);
  const anlegen = async (e) => {
    e.preventDefault();
    setLaeuft(true);
    try {
      const felder = (t) => ({ label: t.label, short: t.short, wappen: t.wappen ?? null, logo: t.customIcon });
      const { version } = await legeSaisonAn({
        id, name, basisVon: getCurrentFifaVersion(), aktivieren: aktiv,
        teams: { AEK: felder(teams.AEK), Real: felder(teams.Real) },
      });
      if (aktiv) localStorage.setItem(K_AKTIV, version);
      window.dispatchEvent(new CustomEvent('fifaVersionsHydrated', { detail: {} }));
      toast.success(`${version} angelegt`);
      onClose();
    } catch (err) {
      toast.error(err.message, { duration: 9000 });
      setLaeuft(false);
    }
  };
  return (
    <Dialog titel="Neue Saison" onClose={onClose} gesperrt={laeuft}>
      <form onSubmit={anlegen} className="space-y-5">
        <div className="grid grid-cols-[6rem_1fr] gap-3">
          <Feld label="Kennung">
            <input value={id} onChange={(e) => setId(e.target.value)} className="form-input" required />
          </Feld>
          <Feld label="Name (freiwillig)">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={id} className="form-input" />
          </Feld>
        </div>
        <VereinFelder teams={teams} onChange={setTeams} />
        <label className="flex items-center gap-3 min-h-[2.75rem] text-sm text-text-primary">
          <input type="checkbox" checked={aktiv} onChange={(e) => setAktiv(e.target.checked)} className="w-5 h-5" />
          Ab jetzt in dieser Saison spielen
        </label>
        <Speichern laeuft={laeuft} disabled={!id.trim()}>Saison anlegen</Speichern>
      </form>
    </Dialog>
  );
}

function VereineBearbeiten({ version, onClose }) {
  const [teams, setTeams] = useState(() => kopie(version));
  const [laeuft, setLaeuft] = useState(false);
  const speichern = async (e) => {
    e.preventDefault();
    setLaeuft(true);
    // Erst die Datenbank: nur oertlich gespeichert waere es beim naechsten Start wieder weg.
    const erg = await pushTeamsToDB(version, teams);
    if (!erg.ok) {
      toast.error(`Nicht gespeichert: ${erg.error?.message || 'die Datenbank hat abgelehnt'}`, { duration: 7000 });
      setLaeuft(false);
      return;
    }
    setVersionTeams(teams, version);
    toast.success('Gespeichert');
    onClose();
  };
  return (
    <Dialog titel={`Vereine in ${version}`} onClose={onClose} gesperrt={laeuft}>
      <form onSubmit={speichern} className="space-y-5">
        <VereinFelder teams={teams} onChange={setTeams} />
        <Speichern laeuft={laeuft} />
      </form>
    </Dialog>
  );
}

/** Alle Saisons: welche läuft, wer spielt darin, welche kommt dazu. */
export default function SaisonenTab() {
  const [, neuZeichnen] = useState(0);
  const [dialog, setDialog] = useState(null); // null | 'neu' | Saisonkennung
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => {
    const neu = () => neuZeichnen((n) => n + 1);
    const ereignisse = ['fifaVersionsHydrated', 'fifaVersionChanged', 'fifaVersionAdded', 'fifaVersionRemoved', 'versionTeamsChanged'];
    ereignisse.forEach((e) => window.addEventListener(e, neu));
    return () => ereignisse.forEach((e) => window.removeEventListener(e, neu));
  }, []);

  const laufend = laufende();
  const saisons = getAvailableFifaVersions().sort((a, b) => nummer(b.id) - nummer(a.id));

  const machLaufend = async (id) => {
    if (!window.confirm(`Ab jetzt in ${id} spielen?\n\nDas gilt für euch beide: neue Spiele landen dann in ${id}.`)) return;
    setLaeuft(true);
    const erg = await setActiveVersionInDB(id);
    setLaeuft(false);
    if (!erg.ok) {
      toast.error(`Nicht umgestellt: ${erg.error?.message || 'die Datenbank hat abgelehnt'}`, { duration: 7000 });
      return;
    }
    localStorage.setItem(K_AKTIV, id);
    setCurrentFifaVersion(id);
    window.dispatchEvent(new CustomEvent('fifaVersionsHydrated', { detail: {} }));
    toast.success(`Ihr spielt jetzt in ${id}`);
  };

  const loeschen = async (id) => {
    setLaeuft(true);
    try {
      // Eine Saison mit Inhalt zu loeschen liesse Spiele ohne Saison zurueck.
      for (const [tabelle, was] of [['matches', 'Spiele'], ['players', 'Spieler'], ['transactions', 'Buchungen']]) {
        const { data, error } = await supabaseDb.select(tabelle, 'id', { eq: { fifa_version: id }, skipFifaFilter: true });
        if (error) throw error;
        if (data.length) { toast.error(`${id} lässt sich nicht löschen, darin liegen noch ${data.length} ${was}.`, { duration: 6000 }); return; }
      }
      if (!window.confirm(`${id} löschen?`)) return;
      const erg = await deleteVersionFromDB(id);
      if (!erg.ok) throw erg.error;
      if (getCurrentFifaVersion() === id) setCurrentFifaVersion(laufend);
      removeCustomFifaVersion(id);
      toast.success(`${id} gelöscht`);
    } catch (e) {
      toast.error(`Nicht gelöscht: ${e?.message || 'die Datenbank hat abgelehnt'}`, { duration: 7000 });
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <div className="p-4 pb-24 mobile-safe-bottom space-y-3">
      <button type="button" onClick={() => setDialog('neu')}
              className="w-full min-h-[2.75rem] rounded-xl bg-system-blue/10 text-system-blue text-sm font-semibold inline-flex items-center justify-center gap-2">
        <Icon name="plus" size={16} strokeWidth={2.4} />Neue Saison
      </button>
      {saisons.map((s) => {
        const teams = getVersionTeams(s.id);
        const istLaufend = s.id === laufend;
        return (
          <div key={s.id} className="modern-card" data-saison={s.id}>
            <div className="flex items-center gap-2 mb-3">
              <h3 className="karten-titel">{s.id}</h3>
              {s.metadata.displayName && s.metadata.displayName !== s.id && <span className="text-footnote text-text-tertiary truncate">{s.metadata.displayName}</span>}
              {istLaufend && <span className="ml-auto chip chip-sm chip-green flex-shrink-0">läuft gerade</span>}
            </div>
            <div className="space-y-2">
              {SEITEN.map(({ key }) => (
                <div key={key} className="flex items-center gap-2.5 min-w-0">
                  <TeamLogo team={key} version={s.id} size="sm" className="flex-shrink-0" />
                  <span className="text-sm text-text-primary truncate">{teams[key]?.label}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-5 mt-2">
              <button type="button" onClick={() => setDialog(s.id)} className="btn-compact min-h-[2.5rem] text-sm font-semibold text-system-blue">Vereine ändern</button>
              {!istLaufend && <button type="button" disabled={laeuft} onClick={() => machLaufend(s.id)} className="btn-compact min-h-[2.5rem] text-sm font-semibold text-system-blue disabled:opacity-50">Darin spielen</button>}
              {!istLaufend && s.isCustom && <button type="button" disabled={laeuft} onClick={() => loeschen(s.id)} className="btn-compact min-h-[2.5rem] text-sm font-semibold text-system-red disabled:opacity-50">Löschen</button>}
            </div>
          </div>
        );
      })}
      <p className="px-1 text-caption1 text-text-tertiary">
        Nur ansehen geht oben rechts im Kopf der App. Der Saisonwechsel mit Abschluss und Draft steht unter Spiele, Saison.
      </p>
      {dialog === 'neu' && <NeueSaison onClose={() => setDialog(null)} />}
      {dialog && dialog !== 'neu' && <VereineBearbeiten version={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
