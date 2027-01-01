import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import ZahlFeld from '../../ZahlFeld';
import LoadingSpinner from '../../LoadingSpinner';
import { Feld, Speichern } from '../../admin/Dialog';
import { zahl } from '../../../utils/zahlen';
import { aendereManager, ladeManager, legeManagerAn } from '../../../utils/manager';

const PERSONEN = [
  { id: 1, farbe: 'text-system-blue', punkt: 'bg-system-blue', name: 'Alexander', gewicht: 110, age: 30 },
  { id: 2, farbe: 'text-system-red', punkt: 'bg-system-red', name: 'Philip', gewicht: 105, age: 30 },
];

/** Name, Alter und Gewicht. Daraus rechnet der Abend den Promillewert. */
export default function PersonenTab() {
  const [werte, setWerte] = useState(null);
  const [fehler, setFehler] = useState(null);
  const [geaendert, setGeaendert] = useState(false);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    let weg = false;
    ladeManager().then(({ data, error }) => {
      if (weg) return;
      if (error) { setFehler(error); return; }
      setWerte(PERSONEN.map((p) => {
        const z = data?.find((m) => m.id === p.id);
        return { id: p.id, da: !!z, name: z?.name ?? p.name, gewicht: z?.gewicht ?? p.gewicht, age: z?.age ?? p.age };
      }));
    });
    return () => { weg = true; };
  }, []);

  if (fehler) {
    return <p className="m-4 modern-card text-footnote text-system-red">Nicht geladen: {fehler.message}. Bitte später noch einmal öffnen.</p>;
  }
  if (!werte) return <LoadingSpinner message="Lade …" />;

  const setze = (id, feld, wert) => {
    setWerte((alt) => alt.map((p) => (p.id === id ? { ...p, [feld]: wert } : p)));
    setGeaendert(true);
  };

  // Die Felder liefern Text, "82,5" waere fuer die Zahlenspalte kein Wert.
  const speichern = async (e) => {
    e.preventDefault();
    setLaeuft(true);
    try {
      for (const p of werte) {
        const daten = { name: p.name.trim(), gewicht: zahl(p.gewicht), age: zahl(p.age) };
        const { error } = p.da ? await aendereManager(p.id, daten) : await legeManagerAn({ id: p.id, ...daten });
        if (error) throw error;
      }
      setWerte((alt) => alt.map((p) => ({ ...p, da: true })));
      setGeaendert(false);
      window.dispatchEvent(new CustomEvent('managerSettingsChanged'));
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      toast.success('Gespeichert');
    } catch (err) {
      toast.error(`Nicht gespeichert: ${err.message}`, { duration: 6000 });
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <form onSubmit={speichern} className="p-4 pb-24 mobile-safe-bottom space-y-3">
      {werte.map((p, i) => (
        <div key={p.id} className="modern-card space-y-3">
          <h3 className={`karten-titel inline-flex items-center gap-2 ${PERSONEN[i].farbe}`}>
            <span className={`w-2.5 h-2.5 rounded-full ${PERSONEN[i].punkt}`} />{p.name || PERSONEN[i].name}
          </h3>
          <Feld label="Name">
            <input value={p.name} onChange={(e) => setze(p.id, 'name', e.target.value)} className="form-input" required />
          </Feld>
          <div className="grid grid-cols-2 gap-3">
            <Feld label="Alter">
              <ZahlFeld ganzzahl wert={p.age} onChange={(w) => setze(p.id, 'age', w)} onFocus={(e) => e.target.select()} className="form-input" />
            </Feld>
            <Feld label="Gewicht in kg">
              <ZahlFeld wert={p.gewicht} onChange={(w) => setze(p.id, 'gewicht', w)} onFocus={(e) => e.target.select()} className="form-input" />
            </Feld>
          </div>
        </div>
      ))}
      <Speichern laeuft={laeuft} disabled={!geaendert} />
      <p className="px-1 text-caption1 text-text-tertiary">Aus Alter und Gewicht wird der Promillewert berechnet.</p>
    </form>
  );
}
