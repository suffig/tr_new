import { dez } from '../../../../utils/zahlen';

/** Betrag deutsch: "7,50 €" statt "7.50€". */
export const euro = (n) => `${dez(n, 2)} €`;

/** Mit Vorzeichen, aber ohne „+0,00 €".*/
export const plusEuro = (n) => `${n > 0 ? '+' : ''}${euro(n)}`;

/**
 * Die beiden Trinker.
 *
 * Die Schluessel sind historisch uneinheitlich: die Verbrauchszaehler laufen
 * unter `alexander`/`philip`, die Stammdaten unter `aek`/`real`. Statt das an
 * jeder Stelle einzeln aufzuloesen, steht die Zuordnung hier einmal.
 */
export const TRINKER = [
  { key: 'alexander', team: 'aek', farbe: 'text-system-blue', knopf: 'bg-system-blue/15 text-system-blue' },
  { key: 'philip', team: 'real', farbe: 'text-system-red', knopf: 'bg-system-red/15 text-system-red' },
];

/**
 * Die zwei Spalten von Schnaps und Sternen. Alexander blau, Philip rot — in
 * diesem Bereich war Philip an zwölf Stellen grün.
 */
export const SEITEN = [
  { key: 'alex', team: 'aek', text: 'text-system-blue', voll: 'bg-system-blue', zart: 'bg-system-blue/10 border-system-blue/25', panel: 'panel-blue' },
  { key: 'philip', team: 'real', text: 'text-system-red', voll: 'bg-system-red', zart: 'bg-system-red/10 border-system-red/25', panel: 'panel-red' },
];
