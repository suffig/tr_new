/**
 * Heute als YYYY-MM-DD in ORTSZEIT.
 *
 * new Date().toISOString() rechnet in UTC: zwischen Mitternacht und 1 bzw. 2 Uhr
 * steht dort noch gestern — also genau dann, wenn an einem Spieleabend
 * eingetragen wird.
 */
export function heuteLokal(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
