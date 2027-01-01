import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '../../icons/Icon';
import Kopierschritt from '../../admin/Kopierschritt';
import { GRUPPEN, liesSicherung, pruefeEinspielen, spieleEin } from '../../../utils/sicherung';

const NAMEN = {
  fifa_versions: 'Saisons', people: 'Spielerakten', players: 'Spieler', matches: 'Spiele', finances: 'Kontostände', transactions: 'Buchungen',
  bans: 'Sperren', spieler_des_spiels: 'Spieler des Spiels', spieler_wechsel: 'Wechsel', draft_sessions: 'Drafts', draft_picks: 'Draft-Wahlen',
  papierkorb: 'Papierkorb', fc26_team_catalog: 'Duell-Teams', team_pull_events: 'Ziehungen', abende: 'Abende', abend_ereignisse: 'Abend-Einträge',
  bier_kategorien: 'Bier-Kategorien', bier_katalog: 'Biere', bierboersen: 'Bierbörsen', bier_verkostungen: 'Verkostungen',
  bierboerse_einstellungen: 'Bier-Einstellungen', manager: 'Personen',
};
const tag = (d) => (d ? new Date(d).toLocaleDateString('de-DE') : '');

/** Ein Satz, an dem man die Zeile wiedererkennt. Ohne passenden: nichts. */
function kurz(tabelle, z) {
  switch (tabelle) {
    case 'matches': return `${tag(z.date)}: ${z.goalsa}:${z.goalsb}`;
    case 'transactions': return `${z.type} ${Number(z.amount).toLocaleString('de-DE')} €`;
    case 'team_pull_events': return `${z.person}: ${z.team_name}`;
    case 'abende': return tag(z.datum);
    case 'papierkorb': return z.titel;
    default: return z.name || null;
  }
}

function Zeile({ tabelle, e }) {
  const teile = [
    e.neu > 0 && { text: `${e.neu} ${e.neu === 1 ? 'kommt' : 'kommen'} zurück`, farbe: 'text-system-green', proben: e.neu_proben, n: e.neu },
    e.geaendert > 0 && { text: `${e.geaendert} ${e.geaendert === 1 ? 'wird' : 'werden'} zurückgesetzt`, farbe: 'text-system-orange', proben: [], n: 0 },
    e.weg > 0 && { text: `${e.weg} ${e.weg === 1 ? 'fällt' : 'fallen'} weg`, farbe: 'text-system-red', proben: e.weg_proben, n: e.weg },
  ].filter(Boolean);
  return (
    <li className="py-2.5">
      <span className="block text-sm font-medium text-text-primary">{NAMEN[tabelle] || tabelle}</span>
      {teile.map((t) => {
        const beispiele = t.proben.map((z) => kurz(tabelle, z)).filter(Boolean);
        return (
          <span key={t.text} className="block text-footnote">
            <span className={`font-semibold ${t.farbe}`}>{t.text}</span>
            {beispiele.length > 0 && <span className="text-text-tertiary"> ({beispiele.join(', ')}{t.n > beispiele.length ? ' …' : ''})</span>}
          </span>
        );
      })}
    </li>
  );
}

/**
 * Eine Sicherung zurückholen: Datei, Auswahl, Vorschau, dann erst schreiben.
 * `sichereJetzt` lädt den jetzigen Stand herunter, `gesichert` sagt, ob das
 * schon geschehen ist. Ohne das gäbe es keinen Weg zurück.
 * `stand` ist eine der wöchentlichen Sicherungen, statt einer Datei.
 */
export default function Einspielen({ stand, gesichert, sichereJetzt, sichernBereit, sicherungLaeuft }) {
  const [datei, setDatei] = useState(null);
  const [gruppen, setGruppen] = useState([]);
  const [vorschau, setVorschau] = useState(null);
  const [laeuft, setLaeuft] = useState(false);
  const [ohneFunktion, setOhneFunktion] = useState(false);

  const uebernimm = (s) => {
    setVorschau(null);
    setDatei(s);
    setGruppen(GRUPPEN.filter((g) => g.tabellen.some((t) => s.tabellen[t])).map((g) => g.id));
  };
  useEffect(() => { if (stand) uebernimm(stand); }, [stand]);

  const waehle = async (f) => {
    if (!f) return;
    setVorschau(null);
    setDatei(null);
    try {
      uebernimm(liesSicherung(await f.text()));
    } catch (e) { toast.error(e.message, { duration: 6000 }); }
  };
  const schalte = (id) => {
    setVorschau(null);
    setGruppen((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  };
  const melde = (error) => {
    if (error.code === 'PGRST202') setOhneFunktion(true);
    else toast.error(error.message, { duration: 9000 });
  };
  const pruefen = async () => {
    setLaeuft(true);
    const { data, error } = await pruefeEinspielen(datei, gruppen);
    setLaeuft(false);
    if (error) { melde(error); return; }
    setOhneFunktion(false);
    setVorschau(data);
  };
  const einspielen = async () => {
    if (!window.confirm(`Den Stand vom ${tag(datei.erstellt)} jetzt einspielen?\n\nAlles, was danach in diesen Bereichen eingetragen wurde, ist dann weg.`)) return;
    setLaeuft(true);
    const { error } = await spieleEin(datei, gruppen, vorschau);
    if (error) { setLaeuft(false); setVorschau(null); melde(error); return; }
    toast.success('Eingespielt. Die App lädt neu.');
    setTimeout(() => window.location.reload(), 1200);
  };

  const aenderungen = vorschau && Object.entries(vorschau).filter(([, e]) => e.neu || e.geaendert || e.weg);

  return (
    <section className="modern-card space-y-4">
      <div>
        <h2 className="karten-titel">Sicherung einspielen</h2>
        <p className="text-footnote text-text-secondary mt-1">
          Stellt einen früheren Stand wieder her, aus einer Datei oder aus der Liste oben. Du siehst vorher genau, was sich ändert.
        </p>
      </div>

      <label className="btn-secondary w-full min-h-[3rem] inline-flex items-center justify-center gap-2 cursor-pointer">
        {datei ? `Sicherung vom ${tag(datei.erstellt)}` : 'Datei wählen'}
        <input type="file" accept=".json,application/json" className="sr-only" disabled={laeuft}
               onChange={(e) => { waehle(e.target.files?.[0]); e.target.value = ''; }} />
      </label>

      {datei && (
        <fieldset disabled={laeuft}>
          <legend className="text-sm font-medium text-text-primary mb-1">Was soll zurück?</legend>
          {GRUPPEN.map((g) => {
            const da = g.tabellen.some((t) => datei.tabellen[t]);
            return (
              <label key={g.id} className={`flex items-center gap-3 min-h-[2.75rem] text-sm text-text-primary ${da ? '' : 'opacity-50'}`}>
                <input type="checkbox" checked={gruppen.includes(g.id)} disabled={!da} onChange={() => schalte(g.id)} className="w-5 h-5" />
                {g.titel}
              </label>
            );
          })}
        </fieldset>
      )}

      {ohneFunktion && (
        <div className="panel-gray rounded-xl p-3">
          <Kopierschritt lade={() => import('../../../../db/37_sicherung_einspielen.sql?raw')}>
            Dafür fehlt noch eine Funktion in der Datenbank. SQL kopieren, in Supabase einfügen und auf „Run“ tippen. Danach hier noch einmal prüfen.
          </Kopierschritt>
        </div>
      )}

      {datei && !vorschau && (
        <button type="button" onClick={pruefen} disabled={laeuft || !gruppen.length} className="btn-primary w-full min-h-[3rem] disabled:opacity-50">
          {laeuft ? 'Wird verglichen …' : 'Änderungen ansehen'}
        </button>
      )}

      {vorschau && !aenderungen.length && (
        <p className="text-sm text-text-primary inline-flex items-center gap-2">
          <Icon name="check" size={18} strokeWidth={2.4} className="text-system-green" />Alles steht schon so wie in der Sicherung.
        </p>
      )}

      {aenderungen?.length > 0 && (
        <>
          <ul className="divide-y divide-separator border-y border-separator">
            {aenderungen.map(([t, e]) => <Zeile key={t} tabelle={t} e={e} />)}
          </ul>
          {!gesichert ? (
            <>
              <p className="text-footnote text-text-secondary">Sichere zuerst den jetzigen Stand, damit du zurückkannst.</p>
              <button type="button" onClick={sichereJetzt} disabled={sicherungLaeuft} className="btn-primary w-full min-h-[3rem] disabled:opacity-50">
                {sicherungLaeuft ? 'Wird erstellt …' : sichernBereit ? 'Datei sichern' : 'Jetzigen Stand sichern'}
              </button>
            </>
          ) : (
            <button type="button" onClick={einspielen} disabled={laeuft}
                    className="w-full min-h-[3rem] rounded-xl bg-system-red text-white font-semibold disabled:opacity-50">
              {laeuft ? 'Wird eingespielt …' : 'Diesen Stand einspielen'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
