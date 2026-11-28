# 04 · Clustering nearby places

## What is about to happen

`cluster.ts` groups candidates that are close to each other so the announcer (next sub-task) can say "several places coming up, tap to choose" instead of reading four names in a row.

- `clusterCandidates(cands, epsM = 800)`: two places are in the same group if they are within 800 m of each other, directly or through a chain. Each group gets its members sorted by score, a centroid, the distance to its nearest member, and the mean relative angle.
- `partition(cands)`: groups with 3 or more members are offered as a picker; smaller groups are flattened back into individual candidates.

```
   ●a ─500m─ ●b ─500m─ ●c          ●d (3 km away)
   └──────── one group ────┘        └ single
   a–c are 1 km apart but still one group: the chain through b links them.
```

## Why

- **Single-link grouping (union–find)** is the simplest rule that matches how places sit along a road: a fort, its temple and the museum at its gate form a chain. A full DBSCAN adds nothing here and is more code to read.
- **800 m epsilon and minimum size 3** are the plan's numbers (PLAN 5.4). Two neighbouring places are still read one after another; three or more become a choice.
- **O(n²) distance checks are fine.** Candidates are already filtered to a few dozen at most; clarity wins over cleverness.
- **Outputs carry what the announcer and the picker need** (sorted members, nearest distance, average angle) so neither has to recompute geometry.

## What I learned

- Union–find with path compression is about ten lines and reads well in tests; the "chained but not directly close" case is the one that proves the single-link behaviour.
- Sorting members by score inside the cluster means the picker's first button is always the most important place, which is the right default when a passenger has one second to tap.
