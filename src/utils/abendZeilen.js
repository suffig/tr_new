import { hoechstwert } from './promille';
import { dez, dezKurz } from './zahlen';

const schuetzen = (roh) => {
  try {
    const l = typeof roh === 'string' ? JSON.parse(roh) : roh;
    return Array.isArray(l) ? l : [];
  } catch { return []; }
};

/** Wer an dem Abend am meisten getroffen hat, bei Gleichstand alle. */
export function besterSchuetze(spiele) {
  const tore = {};
  for (const g of spiele.flatMap((m) => [...schuetzen(m.goalslista), ...schuetzen(m.goalslistb)])) {
    const name = typeof g === 'string' ? g : g?.player;
    if (name && !name.startsWith('Eigentore_')) tore[name] = (tore[name] || 0) + (Number(g.count) || 1);
  }
  const anzahl = Math.max(0, ...Object.values(tore));
  return anzahl ? { anzahl, namen: Object.keys(tore).filter((n) => tore[n] === anzahl) } : null;
}

/**
 * Was ueber einen Abend auf dem Bild steht. Zeilen ohne Werte fehlen.
 * @param {object} a ein Abend aus dem Rueckblick
 * @param {object[]} getrunken Ereignisse dieses Abends
 * @param {{alexander: number, philip: number}} gewichte
 */
export function abendZeilen(a, getrunken, gewichte) {
  const paar = (je, zeige = dezKurz) => (je.alexander > 0 || je.philip > 0
    ? { paar: [zeige(je.alexander), zeige(je.philip)] } : null);
  const { stand } = a;
  const kurze = {
    alexander: stand.shot20.alexander + stand.shot40.alexander + stand.schnaps.alexander,
    philip: stand.shot20.philip + stand.shot40.philip + stand.schnaps.philip,
  };
  const spitze = Object.fromEntries(['alexander', 'philip'].map((p) => [p, hoechstwert(getrunken, p, gewichte[p])]));
  const s = besterSchuetze(a.spiele);
  return [
    ['Tore', a.spiele.length > 0 && { paar: [String(a.bilanz.toreA), String(a.bilanz.toreB)] }],
    ['Bester Torschütze', s && { wert: `${s.namen.slice(0, 2).join(', ')}${s.namen.length > 2 ? ' …' : ''} (${s.anzahl})` }],
    ['Sterne', paar(stand.sterne)],
    ['Biere', paar(stand.bier)],
    ['Bierbörse', a.bStat?.glaeser > 0 && { wert: `${a.bStat.glaeser} ${a.bStat.glaeser === 1 ? 'Glas' : 'Gläser'}, ${dezKurz(a.bStat.liter)} l` }],
    ['Schnäpse und Shots', paar(kurze)],
    ['Höchstwert', paar(spitze, (n) => `${dez(n, 2)} ‰`)],
    ['Blackjack', paar(stand.bj, (n) => `${dez(n, 2)} €`)],
  ].filter(([, w]) => w);
}
