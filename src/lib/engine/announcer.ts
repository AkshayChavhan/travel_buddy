import type { Candidate } from "./candidates";
import { partition, type Cluster } from "./cluster";
import type { TravelMode } from "./mode";
import { announcementText, clusterText, type Units } from "./phrase";

// The policy: given what is around us right now, what (if anything) should
// be said next (PLAN 5.4). Pure: state in, state + actions out. The caller
// owns the clock, the speech engine and the store.

export type AnnouncerAction =
  | { type: "speak"; candidate: Candidate; text: string }
  | { type: "cluster"; cluster: Cluster; text: string }
  | { type: "nearby"; candidates: Candidate[] }; // open the Nearby list (stopped mode)

export type AnnouncerState = {
  announced: Set<string>; // place ids spoken or offered this trip
  lastSpokenAt: number; // epoch ms of the last utterance start
  stoppedHandled: boolean; // Nearby already opened for the current stop
  held: Map<string, Candidate>; // seen while paused with onPause = "hold"
};

export const initialAnnouncerState = (): AnnouncerState => ({
  announced: new Set(),
  lastSpokenAt: Number.NEGATIVE_INFINITY, // so the first announcement is never blocked by cooldown
  stoppedHandled: false,
  held: new Map(),
});

export type AnnouncerInput = {
  now: number;
  mode: TravelMode;
  candidates: Candidate[]; // already filtered for this mode
  busy: boolean; // speech in progress: nothing new is started
  paused: boolean;
  onPause: "hold" | "drop";
  language: string;
  units: Units;
};

export const COOLDOWN_MS: Record<TravelMode, number> = { driving: 20_000, walking: 10_000, stopped: 0 };

export function planAnnouncements(state: AnnouncerState, input: AnnouncerInput): { state: AnnouncerState; actions: AnnouncerAction[] } {
  const { now, mode, busy, paused, onPause, language, units } = input;
  let s: AnnouncerState = { ...state, announced: new Set(state.announced), held: new Map(state.held) };
  const actions: AnnouncerAction[] = [];

  // Stopped: open the Nearby list once per stop, speak nothing on its own.
  if (mode === "stopped") {
    if (!s.stoppedHandled && !paused) {
      s.stoppedHandled = true;
      actions.push({ type: "nearby", candidates: input.candidates });
    }
    return { state: s, actions };
  }
  s.stoppedHandled = false;

  const fresh = input.candidates.filter((c) => !s.announced.has(c.place.id));

  if (paused) {
    // Hold: remember what went by so it can be offered on resume. Drop: forget.
    if (onPause === "hold") for (const c of fresh) s.held.set(c.place.id, c);
    return { state: s, actions };
  }

  // Merge anything held during a pause back in, then clear the hold.
  const pool = [...fresh];
  for (const c of s.held.values()) if (!s.announced.has(c.place.id) && !pool.some((p) => p.place.id === c.place.id)) pool.push(c);
  s.held.clear();

  if (busy || pool.length === 0) return { state: s, actions };
  if (now - s.lastSpokenAt < COOLDOWN_MS[mode]) return { state: s, actions };

  const { groups, singles } = partition(pool);

  // A group within 1 km of its nearest member takes precedence: the user must
  // choose before the places are behind them. Nearest group first.
  const group = groups.filter((g) => g.distanceM <= 1_500).sort((a, b) => a.distanceM - b.distanceM)[0];
  if (group) {
    for (const m of group.members) s.announced.add(m.place.id);
    s.lastSpokenAt = now;
    actions.push({ type: "cluster", cluster: group, text: clusterText(group.members) });
    return { state: s, actions };
  }

  // Otherwise the single most important candidate (candidates are pre-sorted
  // by score then distance; groups further away wait until they are near).
  const next = singles[0] ?? groups.sort((a, b) => a.distanceM - b.distanceM)[0]?.members[0];
  if (next) {
    s.announced.add(next.place.id);
    s.lastSpokenAt = now;
    actions.push({ type: "speak", candidate: next, text: announcementText(next, language, units) });
  }
  return { state: s, actions };
}
