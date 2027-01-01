import { useState } from 'react';
import toast from 'react-hot-toast';
import { heuteLokal } from '../../../../utils/datum';
import { supabaseDb } from '../../../../utils/supabase';
import { Modal } from './Bausteine';

/** Börse anlegen. */
export function BoersenFormular({ boerse, onSchliessen, onFertig }) {
  // Bisher konnte man eine Boerse nur anlegen und loeschen. Ein Tippfehler im
  // Namen oder ein falsches Datum liessen sich nur beheben, indem man den
  // ganzen Abend samt Bieren weggeworfen und neu eingetragen hat.
  const [name, setName] = useState(boerse?.name || '');
  const [ort, setOrt] = useState(boerse?.ort || '');
  const [tag, setTag] = useState(() => boerse?.datum || heuteLokal());
  const [notiz, setNotiz] = useState(boerse?.notiz || '');
  const [speichert, setSpeichert] = useState(false);

  const speichern = async (e) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Die Börse braucht einen Namen.'); return; }
    setSpeichert(true);
    const daten = {
      name: name.trim(), ort: ort.trim() || null, datum: tag, notiz: notiz.trim() || null,
    };
    const { error } = boerse
      ? await supabaseDb.update('bierboersen', daten, boerse.id)
      : await supabaseDb.insert('bierboersen', daten);
    setSpeichert(false);
    if (error) { toast.error('Konnte nicht gespeichert werden.'); return; }
    toast.success(boerse ? 'Geändert.' : 'Bierbörse angelegt.');
    onFertig();
  };

  return (
    <Modal titel={boerse ? 'Bierbörse ändern' : 'Neue Bierbörse'} onSchliessen={onSchliessen}>
      <form onSubmit={speichern} className="space-y-3">
        <label className="block">
          <span className="text-footnote text-text-secondary">Name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="form-input w-full mt-1"
                 placeholder="z. B. Bierbörse Dortmund" autoFocus />
        </label>
        <label className="block">
          <span className="text-footnote text-text-secondary">Ort</span>
          <input value={ort} onChange={(e) => setOrt(e.target.value)} className="form-input w-full mt-1" />
        </label>
        <label className="block">
          <span className="text-footnote text-text-secondary">Datum</span>
          <input type="date" value={tag} onChange={(e) => setTag(e.target.value)} className="form-input w-full mt-1" />
        </label>
        <label className="block">
          <span className="text-footnote text-text-secondary">Notiz</span>
          <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={2}
                    className="form-input w-full mt-1 resize-none"
                    placeholder="Wer war dabei, wie war der Abend …" />
        </label>
        <button type="submit" disabled={speichert} className="btn-primary w-full">
          {speichert ? 'Speichert…' : boerse ? 'Änderungen sichern' : 'Anlegen'}
        </button>
      </form>
    </Modal>
  );
}
