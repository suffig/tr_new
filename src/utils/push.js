/**
 * Meldungen an Geraete, auf denen die App geschlossen ist.
 *
 * Den Versand macht die Edge Function `push` (supabase/functions/push). Dieses
 * Geraet meldet dort nur seine Adresse an und gibt Bescheid, wenn es etwas zu
 * melden gibt. Solange die Function nicht eingerichtet ist, bleibt alles beim
 * Alten: Meldungen kommen, solange die App offen ist.
 */
import { supabase, tabelleFehlt, usingFallback } from './supabase';
import { meldungText, meldungTitel } from './meldungen';

const MERKER = 'fusta_push_abo';
const moeglich = () => !usingFallback && typeof window !== 'undefined'
  && 'PushManager' in window && 'serviceWorker' in navigator;

/** Kommen hier Meldungen auch bei geschlossener App an? */
export const hatAbo = () => { try { return localStorage.getItem(MERKER) === '1'; } catch { return false; } };
const merke = (an) => { try { if (an) localStorage.setItem(MERKER, '1'); else localStorage.removeItem(MERKER); } catch { /* egal */ } };

const alsBytes = (b64url) => {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};
const selberSchluessel = (abo, bytes) => {
  const alt = abo.options?.applicationServerKey;
  if (!alt) return true;
  const a = new Uint8Array(alt);
  return a.length === bytes.length && a.every((x, i) => x === bytes[i]);
};

/** @returns {Promise<boolean>} true, wenn Push bei geschlossener App klappt */
export async function meldeAbo() {
  if (!moeglich()) return false;
  try {
    const { data, error } = await supabase.functions.invoke('push', { body: { art: 'schluessel' } });
    if (error || !data?.schluessel) throw error || new Error('kein Schlüssel');
    const bytes = alsBytes(data.schluessel);
    const sw = await navigator.serviceWorker.ready;
    let abo = await sw.pushManager.getSubscription();
    if (abo && !selberSchluessel(abo, bytes)) { await abo.unsubscribe(); abo = null; }
    abo ??= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    const { endpoint, keys } = abo.toJSON();
    const r = await supabase.from('push_abos')
      .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
    if (r.error) throw r.error;
    merke(true);
    return true;
  } catch (e) {
    console.warn('[Push] nicht angemeldet:', e?.message || e);
    // Ohne Netz bleibt ein bestehendes Abo gueltig.
    if (navigator.onLine !== false) merke(false);
    return hatAbo();
  }
}

export async function loescheAbo() {
  merke(false);
  if (!moeglich()) return;
  try {
    const sw = await navigator.serviceWorker.getRegistration();
    const abo = await sw?.pushManager.getSubscription();
    if (!abo) return;
    await supabase.from('push_abos').delete().eq('endpoint', abo.endpoint);
    await abo.unsubscribe();
  } catch (e) { console.warn('[Push] nicht abgemeldet:', e?.message || e); }
}

/** Dem anderen Bescheid geben. Darf scheitern, ohne dass es jemanden stoert. */
export function sendePush(type, data) {
  if (usingFallback) return;
  supabase.functions.invoke('push', {
    body: { art: 'melden', typ: type, titel: meldungTitel(type, data), text: meldungText(type, data) },
  }).catch(() => {});
}

/**
 * Was ist schon eingerichtet? Ein Anruf bei der Function genuegt fuer die
 * Schritte am Server: ohne sie kommt 404, ohne Tabelle ein Fehler.
 * @returns {Promise<{tabelle: boolean, funktion: boolean}>}
 */
export async function pruefeEinrichtung() {
  if (usingFallback) return { tabelle: false, funktion: false };
  const [t, f] = await Promise.all([
    supabase.from('push_abos').select('id').limit(1),
    supabase.functions.invoke('push', { body: { art: 'schluessel' } }),
  ]);
  if (t.error && !tabelleFehlt(t.error)) throw t.error;
  return { tabelle: !t.error, funktion: !f.error && !!f.data?.schluessel };
}

/** Meldung an die eigenen Geraete. @returns {Promise<number>} wie viele erreicht wurden */
export async function testePush() {
  const { data, error } = await supabase.functions.invoke('push', {
    body: { art: 'test', typ: 'test', titel: '90Proof', text: 'Push funktioniert auf diesem Gerät.' },
  });
  if (error) throw error;
  return data?.gesendet || 0;
}
