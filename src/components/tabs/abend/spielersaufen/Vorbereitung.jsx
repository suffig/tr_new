import Icon from '../../../icons/Icon';
import ZahlFeld from '../../../ZahlFeld';
import { pc } from './daten';

export default function Vorbereitung({
  setMPS, data, newPName, setNewPName, addParticipant, editingP, setEditingP, confirmRenameP,
  delParticipant, activePCount, fullReset,
}) {
  return (
    <div className="space-y-5">

      {/* Shot rule */}
      <div className="bg-bg-elevated border border-border-light rounded-2xl p-4 shadow-sm">
        <h3 className="karten-titel mb-1 inline-flex items-center gap-2"><Icon name="glass" size={18} strokeWidth={2.2} />Shot-Regel</h3>
        <p className="text-xs text-text-tertiary mb-3">
          Jede wievielte Nennung (über <em>alle</em> Spieler eines Teilnehmers zusammen) = 1 Shot?
        </p>
        <div className="flex gap-2 flex-wrap items-center mb-2">
          {[1,2,3,4,5].map(n => (
            <button key={n} onClick={() => setMPS(n)}
              className={`w-11 h-11 rounded-xl font-bold text-lg transition-all active:scale-95 ${data.settings.mentionsPerShot===n ? 'bg-system-orange text-white shadow-md' : 'bg-bg-tertiary text-text-secondary border border-border-light'}`}>
              {n}
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-text-tertiary">Eigener:</span>
            <ZahlFeld ganzzahl wert={String(data.settings.mentionsPerShot)}
              onChange={setMPS} aria-label="Eigene Anzahl Nennungen pro Shot"
              className="w-14 h-10 text-center border border-border-medium rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-system-orange" />
          </div>
        </div>
        <div className="bg-system-orange/10 rounded-xl px-3 py-2 text-xs text-system-orange font-medium">
          Beispiel: Teilnehmer hat Spieler A + B → A: 1 Nennung + B: 1 Nennung
          = <strong>2 gesamt</strong> → {data.settings.mentionsPerShot <= 2 ? `${Math.floor(2 / data.settings.mentionsPerShot)} ${data.settings.mentionsPerShot === 1 ? 'Shots' : 'Shot'}` : `noch kein Shot (Schwelle ${data.settings.mentionsPerShot})`}
        </div>
      </div>

      {/* Participants */}
      <div className="bg-bg-elevated border border-border-light rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="karten-titel inline-flex items-center gap-2"><Icon name="users" size={18} strokeWidth={2.2} />Mitspieler</h3>
          <span className="text-xs bg-bg-tertiary text-text-tertiary px-2 py-0.5 rounded-full">{data.participants.length}</span>
        </div>
        <div className="flex gap-2 mb-4">
          <input value={newPName} onChange={e => setNewPName(e.target.value)}
            onKeyDown={e => e.key==='Enter' && addParticipant()}
            placeholder="Name eingeben…"
            className="flex-1 min-w-0 border border-border-medium rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-system-orange" />
          <button onClick={addParticipant} aria-label="Mitspieler hinzufügen"
            className="flex-shrink-0 bg-system-orange hover:bg-system-orange active:scale-95 text-white px-4 rounded-xl font-bold text-xl transition-all">+</button>
        </div>
        <div className="space-y-2">
          {data.participants.map(p => {
            const c = pc(p); const isEditing = editingP?.id === p.id;
            return (
              <div key={p.id} className={`flex items-center gap-2 p-2.5 ${c.panel}`}>
                <div className={`w-2.5 h-2.5 rounded-full ${c.dot} flex-shrink-0`} />
                {isEditing ? (
                  <>
                    <input value={editingP.name} onChange={e => setEditingP(ep => ({ ...ep, name: e.target.value }))}
                      onKeyDown={e => { if(e.key==='Enter') confirmRenameP(); if(e.key==='Escape') setEditingP(null); }}
                      className="flex-1 border border-border-medium rounded-lg px-2 py-1 text-sm" autoFocus />
                    <button onClick={confirmRenameP} aria-label="Umbenennen bestätigen" className="btn-compact text-system-green p-1.5"><Icon name="check" size={16} strokeWidth={2.6} /></button>
                    <button onClick={() => setEditingP(null)} aria-label="Abbrechen" className="btn-compact text-text-tertiary p-1.5"><Icon name="x" size={16} strokeWidth={2.4} /></button>
                  </>
                ) : (
                  <>
                    <span className={`flex-1 font-semibold text-sm ${c.text}`}>{p.name}</span>
                    <span className="text-xs text-text-tertiary">{(data.assignments[p.id]||[]).length} Spieler</span>
                    <button onClick={() => setEditingP({ id: p.id, name: p.name })} aria-label={`${p.name} umbenennen`} className="btn-compact text-text-tertiary hover:text-text-secondary p-1.5"><Icon name="edit" size={15} strokeWidth={2.2} /></button>
                    <button onClick={() => delParticipant(p.id)} aria-label={`${p.name} entfernen`} className="btn-compact text-system-red/70 hover:text-system-red p-1.5"><Icon name="trash" size={15} strokeWidth={2.2} /></button>
                  </>
                )}
              </div>
            );
          })}
          {!data.participants.length && <p className="text-sm text-text-tertiary text-center py-3">Noch keine Mitspieler</p>}
        </div>
      </div>

      {/* Checklist */}
      <div className="panel-orange rounded-2xl p-4">
        <h4 className="karten-titel text-system-orange mb-2 inline-flex items-center gap-1.5"><Icon name="check" size={15} strokeWidth={2.4} />Bereit zum Spielen?</h4>
        {[
          { ok: data.participants.length >= 2, label: `≥ 2 Mitspieler (${data.participants.length})` },
          { ok: activePCount('home') >= 1,     label: `Heimteam hat Spieler (${activePCount('home')})` },
          { ok: activePCount('away') >= 1,     label: `Auswärtsteam hat Spieler (${activePCount('away')})` },
          { ok: Object.values(data.assignments).some(a => a.length > 0), label: 'Spieler ausgelost' },
        ].map((item, i) => (
          <div key={i} className="flex items-center gap-2 text-sm mb-1">
            <span className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
              item.ok ? 'bg-system-green border-system-green text-white' : 'border-border-strong'}`}>
              {item.ok && <Icon name="check" size={10} strokeWidth={3} />}
            </span>
            <span className={item.ok ? 'text-system-green' : 'text-text-tertiary'}>{item.label}</span>
          </div>
        ))}
      </div>

      {/* Danger zone */}
      <div className="panel-red rounded-2xl p-4">
        <h4 className="karten-titel text-system-red mb-2 inline-flex items-center gap-1.5"><Icon name="warning" size={15} strokeWidth={2.2} /> Reset</h4>
        <button onClick={fullReset}
          className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-system-red/15 hover:bg-system-red/25 active:scale-95 text-system-red font-semibold text-sm border border-system-red/25 transition-all">
          <Icon name="trash" size={15} strokeWidth={2.2} /> Alles zurücksetzen (Neues Setup)
        </button>
      </div>
    </div>
  );
}
