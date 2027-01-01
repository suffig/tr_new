// Schickt Meldungen an die Geraete des jeweils anderen, auch bei geschlossener App.
//
// Einrichtung: docs/push-notifications-setup.md
// "Verify JWT" muss AUS sein. Wer ruft, prueft die Function selbst (getUser).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
};
// Verlangen die Push-Dienste von Apple und Google: wer schickt hier?
const ABSENDER = 'https://suffig.github.io/tr_new/';
const antwort = (daten: unknown, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function geheim(): string {
  const neu = Deno.env.get('SUPABASE_SECRET_KEYS');
  const schluessel = neu ? JSON.parse(neu).default : undefined;
  return schluessel ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const db = createClient(Deno.env.get('SUPABASE_URL')!, geheim(), { auth: { persistSession: false } });

/** Beim ersten Aufruf erzeugt, danach immer derselbe. Nur die Function kann ihn lesen. */
async function vapid() {
  const lies = async () => {
    const { data, error } = await db.from('push_schluessel').select('*').eq('id', 1).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  };
  const da = await lies();
  if (da) return da;
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  // Rufen beide Handys gleichzeitig zum ersten Mal, gewinnt eines.
  await db.from('push_schluessel').upsert(
    { id: 1, oeffentlich: publicKey, privat: privateKey }, { onConflict: 'id', ignoreDuplicates: true });
  return (await lies())!;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return antwort({ fehler: 'Nicht angemeldet' }, 401);

    const { art, typ, titel, text } = await req.json();
    const schluessel = await vapid();
    if (art === 'schluessel') return antwort({ schluessel: schluessel.oeffentlich });
    if (art !== 'melden' && art !== 'test') return antwort({ fehler: 'Unbekannte Art' }, 400);

    // Meldungen gehen an den anderen, ein Test an die eigenen Geraete.
    const alle = db.from('push_abos').select('*');
    const { data: abos, error } = await (art === 'test' ? alle.eq('user_id', user.id) : alle.neq('user_id', user.id));
    if (error) throw new Error(error.message);

    const nachricht = JSON.stringify({
      typ: String(typ ?? '').slice(0, 40),
      titel: String(titel ?? '').slice(0, 80),
      text: String(text ?? '').slice(0, 200),
    });
    const ergebnisse = await Promise.allSettled((abos ?? []).map((a) =>
      webpush.sendNotification(
        { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, nachricht,
        {
          TTL: 6 * 3600,
          vapidDetails: {
            subject: ABSENDER,
            publicKey: schluessel.oeffentlich,
            privateKey: schluessel.privat,
          },
        })));

    // 404 und 410: das Geraet hat Push abgestellt oder die App geloescht.
    const tot = (abos ?? []).filter((_, i) => {
      const r = ergebnisse[i];
      return r.status === 'rejected' && [404, 410].includes(r.reason?.statusCode);
    }).map((a) => a.id);
    if (tot.length) await db.from('push_abos').delete().in('id', tot);

    for (const r of ergebnisse) if (r.status === 'rejected') console.error('push', r.reason?.statusCode, r.reason?.message);
    return antwort({ gesendet: ergebnisse.filter((r) => r.status === 'fulfilled').length, entfernt: tot.length });
  } catch (e) {
    console.error(e);
    return antwort({ fehler: 'Interner Fehler' }, 500);
  }
});
