import { useState } from 'react';
import ZahlFeld from '../ZahlFeld';
import { zahl } from '../../utils/zahlen';
import { supabaseDb } from '../../utils/supabase';
import { loescheSpieler } from '../../utils/papierkorb';
import { meldeEingetragen } from '../rueckgaengig';
import { POSITIONS } from '../../utils/errorHandling';
import toast from 'react-hot-toast';

import Dialog, { Feld, Speichern, TeamWahl } from './Dialog';

// Position labels for display (matching POSITIONS from errorHandling.js)
const POSITION_LABELS = {
  'TH': 'Torwart (TH)',
  'LV': 'Linker Verteidiger (LV)',
  'RV': 'Rechter Verteidiger (RV)',
  'IV': 'Innenverteidiger (IV)',
  'ZDM': 'Zentrales defensives Mittelfeld (ZDM)',
  'ZM': 'Zentrales Mittelfeld (ZM)',
  'ZOM': 'Zentrales offensives Mittelfeld (ZOM)',
  'LM': 'Linkes Mittelfeld (LM)',
  'RM': 'Rechtes Mittelfeld (RM)',
  'LF': 'Linksaußen (LF)',
  'RF': 'Rechtsaußen (RF)',
  'ST': 'Stürmer (ST)',
};

export default function SpielerFormular({ onClose }) {
  const [formData, setFormData] = useState({
    name: '',
    team: '',
    position: '',
    goals: 0,
    value: 0,
    //status: 'active'
  });
  const [loading, setLoading] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const parsedValue = zahl(formData.value);
      if (Number.isFinite(parsedValue) && parsedValue < 0) {
        throw new Error('Marktwert darf nicht negativ sein');
      }
      // Check if player already exists
      const existingPlayer = await supabaseDb.select('players', '*', { 
        eq: { name: formData.name.trim(), team: formData.team.trim() } 
      });

      if (existingPlayer.data && existingPlayer.data.length > 0) {
        throw new Error(`Spieler "${formData.name}" existiert bereits im Team "${formData.team}"`);
      }

      const result = await supabaseDb.insert('players', {
        name: formData.name.trim(),
        team: formData.team.trim(),
        position: formData.position.trim().toUpperCase(),
        goals: zahl(formData.goals) || 0,
        value: parsedValue || 0,
        //status: formData.status || 'active'
      });

      if (result.error) {
        throw new Error(`Player insert failed: ${result.error.message}`);
      }
      
      // Reset form and close modal
      setFormData({
        name: '',
        team: '',
        position: '',
        goals: 0,
        value: 0,
        //status: 'active'
      });
      onClose();
      
      // Show success message + refresh other views (Kader, Stats, Duell)
      meldeEingetragen(`${result.data?.name || formData.name} hinzugefügt`, async () => {
        await loescheSpieler(result.data);
        window.dispatchEvent(new CustomEvent('fusta-refresh'));
      });
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
    } catch (error) {
      console.error('Player submission error:', error);
      toast.error(error.message || 'Fehler beim Hinzufügen des Spielers');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = formData.name && formData.team && formData.position && formData.value !== '';

  return (
    <Dialog titel="Neuer Spieler" onClose={onClose} gesperrt={loading}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Player Name */}
        <Feld label="Spielername">
          <input
            type="text"
            value={formData.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            className="form-input"
            placeholder="Name"
            required
            disabled={loading}
          />
        </Feld>

        <TeamWahl ehemalige wert={formData.team} onWahl={(t) => handleInputChange('team', t)} disabled={loading} />

        {/* Position */}
        <Feld label="Position">
          <select
            value={formData.position}
            onChange={(e) => handleInputChange('position', e.target.value)}
            className="form-input"
            required
            disabled={loading}
          >
            <option value="">Position wählen</option>
            {POSITIONS.map((position) => (
              <option key={position} value={position}>
                {POSITION_LABELS[position]}
              </option>
            ))}
          </select>
        </Feld>

        {/* Market Value */}
        <Feld label="Marktwert in Mio €">
          <ZahlFeld
            wert={formData.value}
            onChange={(w) => handleInputChange('value', w)}
            onFocus={(e) => e.target.select()}
            className="form-input"
            placeholder="0,0"
            disabled={loading}
          />
        </Feld>
        
        {/* Goals */}
        <Feld label="Tore bisher">
          <ZahlFeld
            ganzzahl
            wert={formData.goals}
            onChange={(w) => handleInputChange('goals', w)}
            onFocus={(e) => e.target.select()}
            className="form-input"
            placeholder="0"
            disabled={loading}
          />
        </Feld>

        <Speichern laeuft={loading} disabled={!isFormValid} />
      </form>
    </Dialog>
  );
}
