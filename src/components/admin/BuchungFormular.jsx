import { useState } from 'react';
import ZahlFeld from '../ZahlFeld';
import { zahl } from '../../utils/zahlen';
import { markSelfInsert } from '../../utils/selfActivity';
import { sendePush } from '../../utils/push';
import { meldeEingetragen } from '../rueckgaengig';
import { buche, loescheBuchung } from '../../services/buchung';
import { heuteLokal } from '../../utils/datum';
import { getTeamDisplay } from '../../constants/teams';
import toast from 'react-hot-toast';
import { wechselEintragen } from '../../utils/spielerWechsel';
import { getCurrentFifaVersion } from '../../utils/fifaVersionManager';
import { useSupabaseQuery } from '../../hooks/useSupabase';

import Dialog, { Feld, Speichern, TeamWahl } from './Dialog';

// Ohne Icon-Feld: die Liste steht in einem <select>, und in einem <option>
// kann kein SVG stehen. Vorher trug jeder Eintrag ein Emoji — die einzige
// Stelle der App, an der eines im Klartext einer Auswahl stand.
const TRANSACTION_TYPES = [
  { value: 'Preisgeld', label: 'Preisgeld' },
  { value: 'Strafe', label: 'Strafe' },
  { value: 'Spielerkauf', label: 'Spielerkauf' },
  { value: 'Spielerverkauf', label: 'Spielerverkauf' },
  { value: 'Echtgeld-Ausgleich', label: 'Echtgeld-Ausgleich' },
  { value: 'SdS Bonus', label: 'Spieler des Spiels Bonus' },
  { value: 'Sonstiges', label: 'Sonstiges' },
];

export default function BuchungFormular({ onClose }) {
  const [formData, setFormData] = useState({
    team: '',
    type: '',
    amount: '',
    info: '',
    date: heuteLokal(),
    // Nur fuer Kauf und Verkauf: welcher Spieler, und wohin er geht.
    spieler: '',
    wechselZiel: '',
  });
  const [loading, setLoading] = useState(false);
  // Fuer die Namensvorschlaege im Spielerfeld.
  const { data: spieler } = useSupabaseQuery('players', 'id,name,team');
  // Fuer die Vorschau der offenen Rechnung beim Echtgeld-Ausgleich.
  const { data: finanzen } = useSupabaseQuery('finances', 'team,debt');

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Auf ganze Euro runden, BEVOR der Betrag irgendwo landet: derselbe Wert
      // geht in die Transaktion UND in den Kontostand. Wuerde man den Rohwert
      // weiterreichen, rundet die Datenbank jede der beiden integer-Spalten
      // einzeln — gebuchter Betrag und Kontostand-Aenderung koennten dann
      // auseinanderlaufen.
      const parsed = zahl(formData.amount);
      if (!Number.isFinite(parsed)) {
        throw new Error('Bitte einen gültigen Betrag eingeben.');
      }
      const amount = Math.round(parsed);

      // Buchung und Kontostand zusammen, siehe services/buchung.js. Frueher
      // wurde ein Fehler beim Kontostand verschluckt: die Transaktion stand in
      // der Liste, das Geld auf keinem Konto.
      const { buchung, gekappt } = await buche({
        date: formData.date,
        type: formData.type.trim(),
        team: formData.team.trim(),
        amount,
        info: formData.info.trim(),
        match_id: null,
      });
      markSelfInsert('transactions', buchung.id);
      sendePush('transaction', buchung);
      if (gekappt > 0) {
        toast.error(`Das Konto reichte nicht: ${gekappt.toLocaleString('de-DE')} € sind nicht gedeckt.`, { duration: 7000 });
      }
      // Kauf und Verkauf sind Wechsel — hier wird der Verlauf mitgeschrieben.
      //
      // ZULETZT, nach der Kontobuchung. Vorher stand dieser Block davor: haette
      // wechselEintragen geworfen statt einen Fehler zurueckzugeben, waere die
      // Transaktion gebucht und der Kontostand NICHT angepasst gewesen — Geld
      // in der Liste, das auf keinem Konto fehlt. Der Verlauf ist die
      // nachrangige Information und gehoert deshalb ans Ende.
      //
      // Bisher endete ein Spielerkauf in einer Geldbuchung, und dass jemand
      // die Seite gewechselt hat, stand nirgends: players.team wurde von Hand
      // ueberschrieben und der alte Wert war weg. Der Wechsel haengt jetzt an
      // der Transaktion (transaktion_id), damit spaeter nachvollziehbar ist,
      // was er gekostet hat.
      //
      // Freiwillig: bleibt das Spielerfeld leer, passiert nichts weiter —
      // eine Sammelbuchung ohne konkreten Spieler soll moeglich bleiben.
      const istWechsel = ['Spielerkauf', 'Spielerverkauf'].includes(formData.type.trim());
      if (istWechsel && formData.spieler.trim()) {
        const nach = formData.type.trim() === 'Spielerkauf'
          ? formData.team.trim()             // wer kauft, bekommt ihn
          : (formData.wechselZiel || 'Ehemalige');
        const { fehler } = await wechselEintragen({
          name: formData.spieler.trim(),
          nach,
          datum: formData.date,
          fifaVersion: getCurrentFifaVersion(),
          transaktionId: buchung?.id ?? null,
          notiz: `${formData.type.trim()} · ${amount.toLocaleString('de-DE')} €`,
        });
        // Die Geldbuchung ist durch — ein Fehler beim Verlauf darf sie nicht
        // zurueckrollen, aber er muss sichtbar sein.
        if (fehler) toast.error(`Wechsel nicht festgehalten: ${fehler.message}`);
      }

      
      // Reset form and close modal
      setFormData({
        team: '',
        type: '',
        amount: '',
        info: '',
        date: heuteLokal(),
        spieler: '',
        wechselZiel: '',
      });
      onClose();
      
      // Show success message
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      // Ein Wechsel haengt nicht an der Geldbuchung: nur die Haelfte
      // zurueckzunehmen waere schlimmer als gar nichts anzubieten.
      if (istWechsel && formData.spieler.trim()) toast.success('Buchung gespeichert');
      else {
        meldeEingetragen('Buchung gespeichert', async () => {
          await loescheBuchung(buchung);
          window.dispatchEvent(new CustomEvent('fusta-refresh'));
        }, { duration: 9000 });
      }
    } catch (error) {
      console.error('Transaction submission error:', error);
      toast.error(error.message || 'Fehler beim Hinzufügen der Transaktion');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = formData.team && formData.type && formData.amount && formData.date;

  // Echtgeld bucht auf die SCHULD, nicht auf den Kontostand — das braucht
  // eigene Worte, siehe unten beim Betragsfeld.
  const istEchtgeld = formData.type === 'Echtgeld-Ausgleich';

  // Was danach dasteht, bevor man speichert.
  //
  // Die Rechnung ist dieselbe wie in buche() (debt + amount) — bewusst
  // nachgebildet und nicht geraten: eine Vorschau, die etwas anderes sagt als
  // die Buchung, waere schlimmer als keine.
  const vorschau = (() => {
    if (!istEchtgeld || !formData.team) return null;
    const betrag = zahl(formData.amount);
    if (!Number.isFinite(betrag) || betrag === 0) return null;
    const zeile = (finanzen || []).find((f) => f.team === formData.team);
    if (!zeile) return null;
    const neu = (zeile.debt || 0) + betrag;
    const name = getTeamDisplay(formData.team) || formData.team;
    return neu <= 0
      ? `${name} schuldet danach nichts mehr.`
      : `${name} schuldet danach ${neu.toLocaleString('de-DE')} €.`;
  })();

  return (
    <Dialog titel="Buchung" onClose={onClose} gesperrt={loading}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TeamWahl wert={formData.team} onWahl={(t) => handleInputChange('team', t)} disabled={loading} />

        {/* Transaction Type */}
        <Feld label="Art">
          <select
            value={formData.type}
            onChange={(e) => handleInputChange('type', e.target.value)}
            className="form-input"
            required
            disabled={loading}
          >
            <option value="">Art wählen</option>
            {TRANSACTION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Feld>

        {/* Spieler — nur bei Kauf und Verkauf. */}
        {['Spielerkauf', 'Spielerverkauf'].includes(formData.type) && (
          <div className="space-y-3 p-3 rounded-xl bg-bg-tertiary">
            <Feld label="Welcher Spieler?">
              <input
                list="fusta-spielerliste"
                value={formData.spieler}
                onChange={(e) => handleInputChange('spieler', e.target.value)}
                placeholder="Name (freiwillig)"
                className="form-input"
                disabled={loading}
              />
              <datalist id="fusta-spielerliste">
                {(spieler || []).map((p) => <option key={p.id} value={p.name} />)}
              </datalist>
            </Feld>

            {formData.type === 'Spielerverkauf' && formData.spieler.trim() && (
              <div>
                <span className="block text-sm font-medium text-text-primary mb-1.5">Wohin geht er?</span>
                <div className="flex gap-1.5">
                  {[
                    { wert: formData.team === 'AEK' ? 'Real' : 'AEK',
                      text: getTeamDisplay(formData.team === 'AEK' ? 'Real' : 'AEK') },
                    { wert: 'Ehemalige', text: 'Ehemalige' },
                  ].map((o) => (
                    <button key={o.wert} type="button"
                            onClick={() => handleInputChange('wechselZiel', o.wert)}
                            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-colors ${
                              (formData.wechselZiel || 'Ehemalige') === o.wert
                                ? 'bg-bg-elevated ring-2 ring-current text-text-primary'
                                : 'bg-bg-secondary text-text-secondary'}`}>
                      {o.text}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-text-muted">
              Wird als Wechsel festgehalten und mit dieser Buchung verknüpft.
            </p>
          </div>
        )}

        {/* Amount */}
        <div>
          <span className="block text-sm font-medium text-text-primary mb-1.5">Betrag (€)</span>
          {/* Ganze Euro: transactions.amount und finances.balance sind
              beide integer-Spalten. Ein Cent-Betrag wuerde beim Speichern
              stillschweigend gerundet — es staende dann etwas anderes in
              der Datenbank als eingegeben. Alle automatischen Buchungen
              sind ohnehin ganze Euro (Preisgeld in 10.000er-Schritten,
              Echtgeld in 5er-Schritten). */}
          {/* KEIN inputMode="numeric": dessen Ziffernblock hat auf dem
              Handy keine Minus-Taste — Ausgaben liessen sich dann gar
              nicht mehr eingeben. Der Schalter daneben dreht das
              Vorzeichen unabhaengig von der Tastatur. */}
          <div className="flex items-center gap-2">
            <ZahlFeld
              ganzzahl
              vorzeichen
              inputMode="text"
              wert={formData.amount}
              onChange={(w) => handleInputChange('amount', w)}
              onFocus={(e) => e.target.select()}
              aria-label="Betrag in Euro"
              className="form-input flex-1"
              placeholder="0"
              required
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => {
                const n = zahl(formData.amount);
                if (!Number.isFinite(n) || n === 0) return;
                handleInputChange('amount', String(-n));
              }}
              disabled={loading}
              aria-label="Vorzeichen umdrehen (Einnahme / Ausgabe)"
              title="Vorzeichen umdrehen"
              className={`flex-shrink-0 px-3 py-3 rounded-xl text-sm font-bold transition-colors ${
                zahl(formData.amount) < 0
                  ? 'bg-system-red/12 text-system-red'
                  : 'bg-system-green/12 text-system-green'
              }`}
            >
              {istEchtgeld
                ? (zahl(formData.amount) < 0 ? '− Beglichen' : '+ Neue Schuld')
                : (zahl(formData.amount) < 0 ? '− Ausgabe' : '+ Einnahme')}
            </button>
          </div>
          {/* Beim Echtgeld-Ausgleich geht es NICHT um Einnahme und
              Ausgabe, sondern um Schuld hoch oder runter — die Buchung
              landet in finances.debt, nicht im Kontostand.
              Mit den alten Beschriftungen waehlte man "+ Einnahme",
              weil man ja Geld bekommt, und erhoehte damit die eigene
              Schuld. Das Wort "Ausgleich" im Typnamen legte zusaetzlich
              nahe, dass ein positiver Betrag etwas begleicht. */}
          {istEchtgeld ? (
            <div className="mt-1.5 panel-gray rounded-lg p-2.5">
              <p className="text-xs text-text-secondary">
                Positiv = <span className="font-semibold">neue Schuld</span>,
                negativ = <span className="font-semibold">beglichen</span>.
                Diese Buchung ändert die offene Rechnung, nicht den Kontostand.
              </p>
              {vorschau && (
                <p className="text-xs text-text-primary mt-1 num-tabular">
                  {vorschau}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-text-muted mt-1">
              Der Knopf daneben wechselt zwischen Einnahme und Ausgabe.
            </p>
          )}
        </div>

        {/* Description */}
        <Feld label="Beschreibung">
          <input
            type="text"
            value={formData.info}
            onChange={(e) => handleInputChange('info', e.target.value)}
            className="form-input"
            placeholder="Wofür?"
            disabled={loading}
          />
        </Feld>

        {/* Date */}
        <Feld label="Datum">
          <input
            type="date"
            value={formData.date}
            onChange={(e) => handleInputChange('date', e.target.value)}
            className="form-input"
            required
            disabled={loading}
          />
        </Feld>

        <Speichern laeuft={loading} disabled={!isFormValid} />
      </form>
    </Dialog>
  );
}
