import type { Candidate } from "./candidates";
import { distanceM } from "./geo";

// Groups candidates that sit close together so the guide offers a choice
// instead of talking over itself (PLAN 5.4). A simple single-link grouping:
// two places are in the same group if they are within `epsM` of each other,
// directly or through a chain of other places.

export type Cluster = {
  members: Candidate[]; // sorted by score desc
  centroid: { lat: number; lng: number };
  distanceM: number; // from the traveller to the nearest member
  relDeg: number | null; // mean relative angle of members
};

export const CLUSTER_EPS_M = 800;
export const CLUSTER_MIN_SIZE = 3;

export function clusterCandidates(cands: Candidate[], epsM = CLUSTER_EPS_M): Cluster[] {
  const n = cands.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (distanceM(cands[i].place, cands[j].place) <= epsM) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, Candidate[]>();
  cands.forEach((c, i) => {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), c]);
  });
  return [...groups.values()].map((members) => {
    members.sort((a, b) => b.place.score - a.place.score || a.distanceM - b.distanceM);
    const lat = members.reduce((s, m) => s + m.place.lat, 0) / members.length;
    const lng = members.reduce((s, m) => s + m.place.lng, 0) / members.length;
    const rels = members.map((m) => m.relDeg).filter((r): r is number => r !== null);
    return {
      members,
      centroid: { lat, lng },
      distanceM: Math.min(...members.map((m) => m.distanceM)),
      relDeg: rels.length ? rels.reduce((a, b) => a + b, 0) / rels.length : null,
    };
  });
}

/** Split into groups big enough to offer as a picker, and loose singles. */
export function partition(cands: Candidate[], epsM = CLUSTER_EPS_M, minSize = CLUSTER_MIN_SIZE) {
  const clusters = clusterCandidates(cands, epsM);
  const groups = clusters.filter((c) => c.members.length >= minSize);
  const singles = clusters.filter((c) => c.members.length < minSize).flatMap((c) => c.members);
  return { groups, singles };
}
