import type { Candidate } from "./candidates";

// Words for directions and distances (PLAN 5.3). Kept separate from the
// policy so translations and voice tuning never touch the engine logic.

export type Units = "metric" | "imperial";

export function directionPhrase(relDeg: number | null): string {
  if (relDeg === null) return "nearby";
  const a = relDeg;
  if (a >= -20 && a <= 20) return "straight ahead";
  if (a > 20 && a <= 70) return "ahead on your right";
  if (a > 70 && a <= 110) return "on your right";
  if (a > 110) return "behind you on the right";
  if (a < -20 && a >= -70) return "ahead on your left";
  if (a < -70 && a >= -110) return "on your left";
  return "behind you on the left";
}

export function distancePhrase(m: number, units: Units = "metric"): string {
  if (m < 300) return "right here";
  if (units === "imperial") {
    const mi = m / 1609.344;
    if (mi < 0.5) return `${Math.round(m / 0.3048 / 100) * 100} feet`;
    const r = mi < 2 ? Math.round(mi * 10) / 10 : Math.round(mi * 2) / 2;
    return `${r} ${r === 1 ? "mile" : "miles"}`;
  }
  if (m < 2000) return `${Math.round(m / 100) * 100} metres`;
  const km = Math.round(m / 500) / 2; // nearest 0.5 km
  return `${km} ${km === 1 ? "kilometre" : "kilometres"}`;
}

/** Narration fields in the user's language, falling back to English. */
export function narrationFor(c: Candidate, language: string) {
  return c.place.translations[language] ?? c.place.en;
}

/** "On your left, 5 kilometres: Bhimbetka. Rock paintings 30,000 years old." */
export function announcementText(c: Candidate, language = "en", units: Units = "metric"): string {
  const n = narrationFor(c, language);
  const dir = directionPhrase(c.relDeg);
  const dist = distancePhrase(c.distanceM, units);
  const where = dist === "right here" ? `${cap(dir)}, right here` : `${cap(dir)}, ${dist}`;
  return `${where}: ${c.place.name}. ${n.famousFor}`;
}

/** "Several places coming up on your left: a fort, two temples and a museum. Tap to choose." */
export function clusterText(cands: Candidate[]): string {
  const counts = new Map<string, number>();
  for (const c of cands) counts.set(c.place.category, (counts.get(c.place.category) ?? 0) + 1);
  const parts = [...counts.entries()].map(([cat, n]) => (n === 1 ? `a ${label(cat)}` : `${numberWord(n)} ${label(cat)}s`));
  const list = parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  const rels = cands.map((c) => c.relDeg).filter((r): r is number => r !== null);
  const avg = rels.length ? rels.reduce((a, b) => a + b, 0) / rels.length : null;
  const dir = directionPhrase(avg);
  const where = dir === "nearby" ? "nearby" : `coming up ${dir}`;
  return `Several places ${where}: ${list}. Tap to choose.`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const numberWord = (n: number) => ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n] ?? String(n);
const LABELS: Record<string, string> = {
  fort: "fort", palace: "palace", monument: "monument", temple: "temple", mosque: "mosque", church: "church",
  gurudwara: "gurudwara", museum: "museum", science: "science centre", cave: "cave", park: "park",
  wildlife: "wildlife sanctuary", waterfall: "waterfall", lake: "lake", dam: "dam", viewpoint: "viewpoint",
  beach: "beach", market: "market", food: "food street", memorial: "memorial", unesco: "heritage site", other: "place",
};
const label = (cat: string) => LABELS[cat] ?? "place";
