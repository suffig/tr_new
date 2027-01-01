import { useState } from 'react';
import { useSupabaseQuery } from '../../hooks/useSupabase';
import { supabaseDb } from '../../utils/supabase';
import toast from 'react-hot-toast';
import { loescheSperre } from '../../utils/papierkorb';
import { meldeEingetragen } from '../rueckgaengig';
import { BAN_TYPES } from '../../constants/banTypes';

import Dialog, { Feld, Speichern, TeamWahl } from './Dialog';

export default function SperreFormular({ onClose }) {
  const { data: players } = useSupabaseQuery('players', '*');
  const [selectedTeam, setSelectedTeam] = useState('');
  const [formData, setFormData] = useState({
    player_id: '',
    type: '',
    reason: '',
    customDuration: 1
  });
  const [loading, setLoading] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Reset player selection when team changes
    if (field === 'team') {
      setFormData(prev => ({ ...prev, player_id: '' }));
    }
  };

  // Get filtered players based on selected team
  const getFilteredPlayers = () => {
    if (!players || !selectedTeam) return [];
    return players.filter(p => p.team === selectedTeam);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const selectedPlayer = players?.find(p => p.id === parseInt(formData.player_id));
      const selectedBanType = BAN_TYPES.find(type => type.value === formData.type);
      
      if (!selectedPlayer) {
        throw new Error('Spieler nicht gefunden');
      }
      
      if (!selectedBanType) {
        throw new Error('Sperrart nicht gefunden');
      }

      // Check if player already has an active ban
      const existingBans = await supabaseDb.select('bans', '*', { 
        eq: { player_id: selectedPlayer.id } 
      });

      const activeBan = existingBans.data?.find(ban => 
        (ban.matchesserved || 0) < (ban.totalgames || 0)
      );

      if (activeBan) {
        throw new Error(`Spieler "${selectedPlayer.name}" ist bereits gesperrt (${activeBan.totalgames - activeBan.matchesserved} Spiele verbleibend)`);
      }

      const finalDuration = selectedBanType.fixedDuration ? selectedBanType.duration : formData.customDuration;

      const result = await supabaseDb.insert('bans', {
        player_id: selectedPlayer.id,
        team: selectedPlayer.team,
        type: selectedBanType.value,
        totalgames: finalDuration,
        matchesserved: 0,
        reason: formData.reason || selectedBanType.value
      });

      if (result.error) {
        throw new Error(`Ban insert failed: ${result.error.message}`);
      }
      
      // Reset form and close modal
      setFormData({
        player_id: '',
        type: '',
        reason: '',
        customDuration: 1
      });
      setSelectedTeam('');
      onClose();
      
      // Show success message
      window.dispatchEvent(new CustomEvent('fusta-refresh'));
      meldeEingetragen(`Sperre für ${selectedPlayer.name} eingetragen`, async () => {
        await loescheSperre(result.data, selectedPlayer.name);
        window.dispatchEvent(new CustomEvent('fusta-refresh'));
      });
    } catch (error) {
      console.error('Ban submission error:', error);
      toast.error(error.message || 'Fehler beim Hinzufügen der Sperre');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = selectedTeam && formData.player_id && formData.type;
  const selectedBanType = BAN_TYPES.find(type => type.value === formData.type);

  return (
    <Dialog titel="Sperre" onClose={onClose} gesperrt={loading}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TeamWahl wert={selectedTeam} disabled={loading}
                  onWahl={(t) => { setSelectedTeam(t); setFormData((prev) => ({ ...prev, player_id: '' })); }} />

        {/* Player Selection */}
        <Feld label="Spieler">
          <select
            value={formData.player_id}
            onChange={(e) => handleInputChange('player_id', e.target.value)}
            className="form-input"
            required
            disabled={loading || !selectedTeam}
          >
            <option value="">
              {!selectedTeam ? 'Bitte zuerst Team wählen' : 'Spieler wählen'}
            </option>
            {getFilteredPlayers().map((player) => (
              <option key={player.id} value={player.id}>
                {player.name} ({player.position})
              </option>
            ))}
          </select>
          {selectedTeam && getFilteredPlayers().length === 0 && (
            <p className="text-xs text-text-muted mt-1">
              Keine Spieler im gewählten Team verfügbar.
            </p>
          )}
        </Feld>

        {/* Ban Type */}
        <Feld label="Sperrart">
          <select
            value={formData.type}
            onChange={(e) => handleInputChange('type', e.target.value)}
            className="form-input"
            required
            disabled={loading}
          >
            <option value="">Sperrart wählen</option>
            {BAN_TYPES.map((banType) => (
              <option key={banType.value} value={banType.value}>
                {banType.icon} {banType.label}
                {banType.fixedDuration 
                  ? ` (${banType.duration} Spiel${banType.duration !== 1 ? 'e' : ''})`
                  : ` (1-${banType.maxDuration} Spiele)`
                }
              </option>
            ))}
          </select>
        </Feld>

        {/* Custom Duration for non-fixed ban types */}
        {selectedBanType && !selectedBanType.fixedDuration && (
          <Feld label="Anzahl Spiele">
            <select
              value={formData.customDuration}
              onChange={(e) => handleInputChange('customDuration', parseInt(e.target.value))}
              className="form-input"
              required
              disabled={loading}
            >
              {Array.from({ length: selectedBanType.maxDuration }, (_, i) => i + 1).map((num) => (
                <option key={num} value={num}>
                  {num} Spiel{num !== 1 ? 'e' : ''}
                </option>
              ))}
            </select>
          </Feld>
        )}

        {/* Reason */}
        <Feld label="Grund (freiwillig)">
          <input
            type="text"
            value={formData.reason}
            onChange={(e) => handleInputChange('reason', e.target.value)}
            className="form-input"
            placeholder="Steht sonst nur die Sperrart"
            disabled={loading}
          />
        </Feld>

        <Speichern laeuft={loading} disabled={!isFormValid} />
      </form>
    </Dialog>
  );
}
