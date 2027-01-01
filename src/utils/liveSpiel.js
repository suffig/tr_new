/**
 * Das laufende Spiel auf dem anderen Handy.
 *
 * Es gibt genau eine Zeile (live_spiel, id 1). Eine Zeile statt eines fluechtigen
 * Rundrufs, damit auch der sofort den Stand sieht, der die App erst in der
 * 60. Minute aufmacht. Ohne db/35 passiert hier einfach nichts.
 */
import { useEffect, useState } from 'react';
import { supabase, supabaseDb, tabelleFehlt, usingFallback } from './supabase';

/** Danach gilt ein nie beendetes Spiel als vergessen. */
const VERGESSEN_MS = 3 * 60 * 60 * 1000;

let offen = null;      // juengster Stand, der noch raus muss
let sendet = false;
let status = 'aus';    // 'aus' | 'da' | 'wartet'
const zuhoerer = new Set();
const setze = (s) => { if (s !== status) { status = s; zuhoerer.forEach((fn) => fn()); } };

export const liveStatus = () => status;
export function beobachteLive(fn) { zuhoerer.add(fn); return () => zuhoerer.delete(fn); }

/** @param {object|null} stand Zustand aus LiveMatchModal, null = Spiel vorbei */
export function sendeLive(stand) {
  if (usingFallback) return;
  offen = { aktiv: !!stand, daten: stand || {}, geaendert: new Date().toISOString() };
  raus();
}

// Immer nur eine Anfrage, danach gleich der juengste Stand: bei drei schnellen
// Toren darf die Antwort auf das erste nicht das dritte ueberschreiben.
async function raus() {
  if (sendet || !offen) return;
  sendet = true;
  const jetzt = offen;
  const { error } = await supabaseDb.update('live_spiel', jetzt, 1);
  sendet = false;
  if (!error) {
    setze(jetzt.aktiv ? 'da' : 'aus');
    if (offen === jetzt) { offen = null; return; }
    raus();
  } else if (tabelleFehlt(error)) {
    offen = null;
    setze('aus');
  } else {
    setze('wartet');
  }
}
if (typeof window !== 'undefined') window.addEventListener?.('online', raus);

/** Spielstand aus den einzelnen Toren. */
export function spielstand(daten) {
  const tore = Array.isArray(daten?.goals) ? daten.goals : [];
  const zahl = (team) => tore.filter((t) => t.team === team).length;
  return { AEK: zahl('AEK'), Real: zahl('Real'), letztes: tore.at(-1) || null };
}

export const istFrisch = (zeile, jetzt = Date.now()) =>
  !!zeile?.aktiv && jetzt - new Date(zeile.geaendert).getTime() < VERGESSEN_MS;

/** @returns {object|null} der Stand, den das andere Geraet gerade eintippt */
export function useLiveSpiel() {
  const [zeile, setZeile] = useState(null);

  useEffect(() => {
    if (usingFallback || typeof supabase.channel !== 'function') return undefined;
    let weg = false;
    const hole = async () => {
      if (document.visibilityState === 'hidden') return;
      const { data } = await supabaseDb.select('live_spiel', '*', { eq: { id: 1 } });
      if (!weg && data?.[0]) setZeile(data[0]);
    };
    hole();
    const kanal = supabase.channel('fusta-live')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_spiel' },
        ({ new: neu }) => { if (neu?.id) setZeile(neu); })
      .subscribe();
    // Im Hintergrund trennt das Handy die Verbindung, Tore gingen verloren.
    document.addEventListener('visibilitychange', hole);
    window.addEventListener('online', hole);
    return () => {
      weg = true;
      document.removeEventListener('visibilitychange', hole);
      window.removeEventListener('online', hole);
      supabase.removeChannel(kanal);
    };
  }, []);

  return istFrisch(zeile) ? zeile.daten : null;
}
