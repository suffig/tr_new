// Geloeschtes aufheben und zurueckholen.
import { mitStapel } from './stapel';

/** Zuletzt in einem Stapel aufrufen: haelt fest, was er bis dahin zuruecknimmt. */
export function lege(stapel, { art, titel, saison }) {
  return stapel.neu('papierkorb', { art, titel, saison, daten: stapel.rueckweg() }).id;
}

/** Spiel vor Buchung, Spieler vor Sperre: das eine verweist auf das andere. */
const REIHE = ['matches', 'players', 'transactions', 'bans'];

/** @returns {Promise<string[]>} was sich nicht zurueckrechnen liess */
export async function stelleWiederHer(eintragId) {
  const { wert } = await mitStapel(async (s) => {
    const [eintrag] = await s.lies('papierkorb', { id: eintragId });
    if (!eintrag) throw new Error('Das liegt nicht mehr im Papierkorb.');
    const { zeilen = [], zahlen = [] } = eintrag.daten || {};

    [...zeilen].sort((a, b) => REIHE.indexOf(a.tabelle) - REIHE.indexOf(b.tabelle))
      .forEach(({ tabelle, zeile }) => s.neu(tabelle, zeile));

    const fehlt = [];
    for (const { tabelle, id, werte } of zahlen) {
      const [zeile] = await s.lies(tabelle, { id });
      if (!zeile) { fehlt.push(tabelle); continue; }
      s.aendere(tabelle, id, Object.fromEntries(Object.entries(werte)
        .map(([f, d]) => [f, Math.max(0, (Number(zeile[f]) || 0) + d)])));
    }
    s.loesche('papierkorb', eintragId);
    return fehlt;
  });
  window.dispatchEvent(new CustomEvent('fusta-refresh'));
  return wert;
}

export async function loescheSpieler(spieler) {
  const { wert, ids, warnungen } = await mitStapel(async (s) => {
    const sperren = await s.lies('bans', { player_id: spieler.id });
    sperren.forEach((b) => s.loesche('bans', b.id));
    const [zeile] = await s.lies('players', { id: spieler.id });
    if (!zeile) throw new Error('Der Spieler ist schon gelöscht.');
    s.loesche('players', zeile.id);
    return lege(s, { art: 'Spieler', titel: zeile.name, saison: zeile.fifa_version });
  });
  if (warnungen.length) throw new Error(`Nur teilweise gelöscht. ${warnungen.join(' · ')}`);
  return ids[wert];
}

export async function loescheSperre(sperre, name) {
  const { wert, ids } = await mitStapel(async (s) => {
    const [zeile] = await s.lies('bans', { id: sperre.id });
    if (!zeile) throw new Error('Die Sperre ist schon gelöscht.');
    s.loesche('bans', zeile.id);
    return lege(s, { art: 'Sperre', titel: `${name}: ${zeile.type}`, saison: zeile.fifa_version });
  });
  return ids[wert];
}
