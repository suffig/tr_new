/**
 * Blackjack am Spieleabend: reine Rechnung ueber das gemeinsame Protokoll.
 *
 * Jedes Spiel ist ein Ereignis `bj` mit dem gewonnenen Betrag, deshalb zeigen
 * beide Handys dasselbe. Unentschieden hat den Betrag 0. „Abrechnen" ist ebenfalls ein
 * Ereignis: es zieht einen Strich, und gezaehlt wird, was danach kommt. Geloescht
 * wird nichts, sonst gaebe es keinen Verlauf ueber die Abende.
 */
export const SPIELE_JE_RUNDE = 10;

const zeit = (e) => new Date(e.ts).getTime() || 0;
const istStrich = (e) => Boolean(e.info?.abrechnung);
const rund = (n) => Math.round(n * 100) / 100;
const summe = (spiele, person) => rund(spiele.filter((e) => e.person === person).reduce((s, e) => s + (Number(e.menge) || 0), 0));

const chronik = (ereignisse) => ereignisse.filter((e) => e.art === 'bj').sort((a, b) => zeit(a) - zeit(b));

const zusammen = (spiele) => ({
  spiele, anzahl: spiele.length, alexander: summe(spiele, 'alexander'), philip: summe(spiele, 'philip'),
});

/**
 * Das Protokoll an den Abrechnungen zerlegt, aelteste zuerst. Das letzte Stueck
 * ohne Strich laeuft noch. Striche ohne Spiel davor (beide haben zugleich
 * abgerechnet) fallen weg.
 */
export function sitzungen(ereignisse) {
  const raus = [];
  let offen = [];
  for (const e of chronik(ereignisse)) {
    if (!istStrich(e)) { offen.push(e); continue; }
    if (offen.length) raus.push({ ...zusammen(offen), strich: e });
    offen = [];
  }
  if (offen.length) raus.push({ ...zusammen(offen), strich: null });
  return raus;
}

/** Was seit der letzten Abrechnung gespielt wurde, auch ueber mehrere Abende. */
export function laufende(ereignisse) {
  const letzte = sitzungen(ereignisse).at(-1);
  return letzte && !letzte.strich ? letzte : zusammen([]);
}

/** Je zehn Spiele eine Runde, die letzte kann unvollstaendig sein. */
export function runden(spiele) {
  const raus = [];
  for (let i = 0; i < spiele.length; i += SPIELE_JE_RUNDE) {
    raus.push({ nr: raus.length + 1, ...zusammen(spiele.slice(i, i + SPIELE_JE_RUNDE)) });
  }
  return raus;
}

/** Vorsprung: positiv fuer Alexander, negativ fuer Philip. */
export const vorsprung = (s) => rund(s.alexander - s.philip);
export const vorn = (s) => (vorsprung(s) > 0 ? 'alexander' : vorsprung(s) < 0 ? 'philip' : null);

/** Ueber alle Sitzungen: wer hat wie oft und mit wie viel vorn gelegen? */
export function bilanz(liste) {
  const b = { alexander: 0, philip: 0, remis: 0, spiele: 0, saldo: 0 };
  for (const s of liste) {
    b[vorn(s) ?? 'remis'] += 1;
    b.spiele += s.anzahl;
    b.saldo = rund(b.saldo + vorsprung(s));
  }
  return b;
}

/**
 * Der Zaehler von frueher (localStorage `bjTracking`) als Liste von Ereignissen.
 * Liegt danach schon eine Abrechnung, ruecken die Spiele dahinter: sonst
 * landeten sie in einer Sitzung, die laengst bezahlt ist.
 */
export function ausAltemZaehler(alt, ereignisse) {
  const spiele = [...(alt?.rounds || []).flatMap((r) => r.games || []), ...(alt?.currentRound?.games || [])];
  const strich = Math.max(0, ...chronik(ereignisse).filter(istStrich).map(zeit));
  return spiele.map((g, i) => ({
    art: 'bj',
    person: g.player || 'alexander',
    menge: g.player ? Number(g.amount) || 0 : 0,
    info: g.player ? null : { unentschieden: true },
    ts: new Date(Math.max(new Date(g.timestamp).getTime() || 0, strich + 1 + i)).toISOString(),
  }));
}
