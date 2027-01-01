import { STERNE_STUFEN as RATING_TIERS } from '../../../utils/fc26Catalog';

// Achievement state for a person (all-time) — drives the unlock toast.
// Mirrors the 12 achievements shown in the stats detail sheet.
export const MILESTONE_LABELS = {
  first: 'Erstes Team', five: 'Erstes 5★-Team', collector10: 'Sammler (10 Teams)',
  collector50: 'Großsammler (50 Teams)', tophunter: 'Top-Jäger (10 × ≥4,5★)',
  national: 'Nationalstolz (5 Nationalteams)', women3: 'Frauenfußball (3 Teams)',
  repeat5: 'Stammverein (1 Team 5×)', underdog: 'Underdog (0,5★-Team)',
  allTiers: 'Alle Stern-Stufen', veteran: 'Veteran (100× bekommen)', complete5: '5★-Komplett',
};

export function computeMilestones(pulls, catalog, pid) {
  const teamOf = new Map(catalog.map((t) => [t.name, t]));
  const total5 = catalog.filter((t) => t.rating === 5).length;
  const counts = new Map();
  // Rueckfall auf die in der Ziehung gespeicherte Wertung — siehe ratingVon().
  const ausZiehung = new Map();
  let total = 0;
  for (const e of pulls) {
    if (e.person !== pid) continue;
    total += 1;
    counts.set(e.team, (counts.get(e.team) || 0) + 1);
    if (Number.isFinite(Number(e.rating))) ausZiehung.set(e.team, Number(e.rating));
  }
  let five = 0, top = 0, nat = 0, women = 0, maxCount = 0;
  const tiers = new Set();
  for (const [name, c] of counts) {
    if (c > maxCount) maxCount = c;
    const t = teamOf.get(name);
    const r = t ? (t.rating ?? null) : (ausZiehung.get(name) ?? null);
    if (r === 5) five += 1;
    if (r != null && r >= 4.5) top += 1;
    // Nur ein Katalogteam ohne Wertung ist eine Nationalmannschaft.
    if (t && t.rating == null) nat += 1;
    if (t?.women) women += 1;
    if (r != null) tiers.add(r);
  }
  return {
    first: total >= 1, five: five >= 1, collector10: counts.size >= 10, collector50: counts.size >= 50,
    tophunter: top >= 10, national: nat >= 5, women3: women >= 3, repeat5: maxCount >= 5,
    underdog: tiers.has(0.5), allTiers: tiers.size >= RATING_TIERS.length,
    veteran: total >= 100, complete5: total5 > 0 && five >= total5,
  };
}

export function relTime(ts) {
  const d = Date.now() - new Date(ts).getTime();
  const min = Math.floor(d / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.floor(min / 60);
  if (h < 24) return `vor ${h} Std.`;
  const days = Math.floor(h / 24);
  return `vor ${days} T.`;
}

export function countsTotal(pulls, personId, sinceTs) {
  let n = 0;
  for (const e of pulls) {
    if (e.person !== personId) continue;
    if (sinceTs && new Date(e.ts).getTime() < sinceTs) continue;
    n += 1;
  }
  return n;
}
