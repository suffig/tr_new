/**
 * Ein Stapel Schreibvorgaenge, der ganz oder gar nicht ankommt.
 *
 * WARUM
 * Ein Spiel einzutragen sind rund zehn Einzelschritte: Spiel, Buchungen, zwei
 * Konten, Tore, Spieler des Spiels, Sperren. Jeder war eine eigene Anfrage.
 * Brach das Netz dazwischen ab, stand ein Spiel ohne Geld in der Datenbank.
 *
 * WIE
 * Der Stapel liest echt, schreibt aber nur in sich selbst; `lies` zeigt dabei
 * schon den kuenftigen Stand. Erst `schreibe` schickt das Ergebnis los, als
 * EINEN Aufruf von `buche_stapel` (db/35_buchungen_am_stueck.sql), den
 * Postgres in einer Transaktion ausfuehrt.
 *
 * Solange die Migration nicht eingespielt ist, gehen dieselben Schritte
 * nacheinander raus wie frueher — ohne Papierkorb und ohne die Garantie.
 */
import { supabaseDb, oderWirf } from './supabase';

const istPlatzhalter = (v) => typeof v === 'string' && /^neu:\d+$/.test(v);
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Kennung eines Vorgangs. Zweimal gesendet wird er trotzdem nur einmal gebucht. */
export function neuerVorgang() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${h()}${h()}-${h()}-4${h().slice(1)}-a${h().slice(1)}-${h()}${h()}${h()}`;
}

/** Kam die Anfrage gar nicht durch? iOS sagt "Load failed", Chrome "Failed to fetch". */
export function istNetzfehler(e) {
  return /failed to fetch|load failed|networkerror|network request failed|internet/i.test(e?.message || '');
}

export const istVeraltet = (e) => e?.code === 'PT409';
const funktionFehlt = (e) => ['PGRST202', '42883'].includes(e?.code);

export class Stapel {
  constructor() {
    this.zeilen = new Map(); // "tabelle:id" -> { tabelle, id, alt, neu }   alt=null: angelegt, neu=null: geloescht
    this.zaehler = 0;
  }

  async lies(tabelle, eq = {}) {
    const geladen = await oderWirf(supabaseDb.select(tabelle, '*', { eq, skipFifaFilter: true }));
    for (const z of geladen || []) {
      const k = `${tabelle}:${z.id}`;
      if (!this.zeilen.has(k)) this.zeilen.set(k, { tabelle, id: z.id, alt: z, neu: { ...z } });
    }
    return [...this.zeilen.values()]
      .filter((e) => e.tabelle === tabelle && e.neu
        && Object.entries(eq).every(([f, v]) => e.neu[f] === v))
      .map((e) => e.neu);
  }

  /** Legt eine Zeile an. Bis zum Schreiben traegt sie eine Platzhalter-id. */
  neu(tabelle, daten) {
    const id = daten.id ?? `neu:${++this.zaehler}`;
    const zeile = { ...daten, id };
    this.zeilen.set(`${tabelle}:${id}`, { tabelle, id, alt: null, neu: zeile });
    return zeile;
  }

  eintrag(tabelle, id) {
    const e = this.zeilen.get(`${tabelle}:${id}`);
    if (!e?.neu) throw new Error(`${tabelle} ${id} ist nicht (mehr) vorhanden.`);
    return e;
  }

  aendere(tabelle, id, werte) { Object.assign(this.eintrag(tabelle, id).neu, werte); }

  loesche(tabelle, id) {
    const e = this.eintrag(tabelle, id);
    if (!e.alt) this.zeilen.delete(`${tabelle}:${id}`);
    else e.neu = null;
  }

  /** Was unterm Strich zu tun ist: je Zeile hoechstens ein Schritt. */
  schritte() {
    const an = [], weg = [], anders = [];
    for (const { tabelle, id, alt, neu } of this.zeilen.values()) {
      if (!alt) {
        const { id: eigene, ...daten } = neu;
        const fest = !istPlatzhalter(eigene);
        an.push({ art: 'neu', tabelle, ref: String(eigene), daten: fest ? neu : daten });
      } else if (!neu) {
        weg.push({ art: 'loeschen', tabelle, id });
      } else {
        const felder = Object.keys(neu).filter((f) => !gleich(neu[f], alt[f]));
        if (!felder.length) continue;
        anders.push({
          art: 'aendern', tabelle, id,
          daten: Object.fromEntries(felder.map((f) => [f, neu[f]])),
          // Hat inzwischen jemand anders gebucht, stimmt die Rechnung nicht mehr.
          erwartet: Object.fromEntries(felder.map((f) => [f, alt[f] ?? null])),
        });
      }
    }
    // Buchung vor Spiel, Sperre vor Spieler: die Datenbank raeumt Buchungen
    // sonst schon mit dem Spiel ab, und der naechste Schritt findet nichts mehr.
    const zuerst = (x) => (['transactions', 'bans'].includes(x.tabelle) ? 0 : 1);
    weg.sort((a, b) => zuerst(a) - zuerst(b));
    // Erst anlegen: scheitert das Neueintragen, steht das alte Spiel noch.
    return [...an, ...weg, ...anders];
  }

  /**
   * Was dieser Stapel zuruecknimmt, in einer Form, die sich wieder einspielen
   * laesst: geloeschte Zeilen ganz, Zahlen als Unterschied. Der Unterschied und
   * nicht der alte Stand, weil bis zum Wiederherstellen weitergespielt wird.
   */
  rueckweg() {
    const zeilen = [], zahlen = [];
    for (const { tabelle, id, alt, neu } of this.zeilen.values()) {
      if (!alt) continue;
      if (!neu) { zeilen.push({ tabelle, zeile: alt }); continue; }
      const werte = {};
      for (const f of Object.keys(neu)) {
        if (!gleich(neu[f], alt[f])) werte[f] = (Number(alt[f]) || 0) - (Number(neu[f]) || 0);
      }
      if (Object.keys(werte).length) zahlen.push({ tabelle, id, werte });
    }
    return { zeilen, zahlen };
  }

  /** @returns {Promise<{ids: object, warnungen: string[]}>} ids: Platzhalter -> echte id */
  async schreibe(vorgang = neuerVorgang()) {
    const schritte = this.schritte();
    if (!schritte.length) return { ids: {}, warnungen: [] };
    if (supabaseDb.stapel) {
      const { data, error } = await supabaseDb.stapel(schritte, vorgang);
      if (!error) return { ids: data?.ids || {}, warnungen: [] };
      if (!funktionFehlt(error)) throw Object.assign(new Error(error.message), { code: error.code });
    }
    return nacheinander(schritte);
  }
}

async function nacheinander(schritte) {
  const ids = {}, warnungen = [];
  let angefangen = false;
  for (const s of schritte) {
    if (s.tabelle === 'papierkorb') continue;
    try {
      if (s.art === 'neu') {
        const daten = Object.fromEntries(Object.entries(s.daten).map(([f, v]) => [f, istPlatzhalter(v) ? ids[v] : v]));
        ids[s.ref] = (await oderWirf(supabaseDb.insert(s.tabelle, daten)))?.id;
      } else if (s.art === 'aendern') {
        await oderWirf(supabaseDb.update(s.tabelle, s.daten, s.id));
      } else {
        await oderWirf(supabaseDb.delete(s.tabelle, s.id));
      }
      angefangen = true;
    } catch (e) {
      // Vor dem ersten Erfolg ist nichts passiert. Danach darf es nicht mehr
      // "nicht gespeichert" heissen, sonst traegt man doppelt ein.
      if (!angefangen) throw Object.assign(new Error(e.message), { code: e.code, unklar: true });
      console.error(`${s.tabelle} ${s.art}:`, e);
      warnungen.push(`${s.tabelle}: ${e.message}`);
    }
  }
  return { ids, warnungen };
}

/**
 * Rechnen, schreiben — und neu rechnen, wenn das andere Geraet schneller war.
 * @param {(s: Stapel) => Promise<any>} rechne
 */
export async function mitStapel(rechne, vorgang = neuerVorgang()) {
  for (let versuch = 1; ; versuch++) {
    const s = new Stapel();
    const wert = await rechne(s);
    try {
      return { wert, ...(await s.schreibe(vorgang)) };
    } catch (e) {
      if (!istVeraltet(e) || versuch === 3) throw e;
    }
  }
}
