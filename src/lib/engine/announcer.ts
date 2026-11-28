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
  /** Nothing further ahead (along the direction of travel) than this is announced yet; it only takes part in grouping. */
  withinM?: number;
};

/** Distance along the direction of travel; plain distance when there is no heading. */
const aheadM = (c: Candidate) =>
  c.relDeg === null ? c.distanceM : Math.max(0, c.distanceM * Math.cos((c.relDeg * Math.PI) / 180));

export const COOLDOWN_MS: Record<TravelMode, number> = { driving: 20_000, walking: 10_000, stopped: 0 };

export function planAnnouncements(state: AnnouncerState, input: AnnouncerInput): { state: AnnouncerState; actions: AnnouncerAction[] } {
  const { now, mode, busy, paused, onPause, language, units } = input;
  const withinM = input.withinM ?? Number.POSITIVE_INFINITY;
  const s: AnnouncerState = { ...state, announced: new Set(state.announced), held: new Map(state.held) };
  const actions: AnnouncerAction[] = [];

  // Stopped: open the Nearby list once per stop, speak nothing on its own.
  if (mode === "stopped") {
    if (!s.stoppedHandled && !paused && input.candidates.length > 0) {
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
  const group = groups.sort((a, b) => a.distanceM - b.distanceM).find((g) => g.members.some((m) => aheadM(m) <= withinM));
  const single = singles.find((c) => aheadM(c) <= withinM); // pool is pre-sorted by score, then distance

  // A group is always offered as a cluster, never member by member (that
  // would shrink it below three and lose the picker). It goes first when it
  // is close (≤ 1.5 km), or when it is nearer than the best single; otherwise
  // the single is passed first and the group waits for the next tick.
  if (group && (!single || group.distanceM <= 1_500 || group.distanceM <= single.distanceM)) {
    for (const m of group.members) s.announced.add(m.place.id);
    s.lastSpokenAt = now;
    actions.push({ type: "cluster", cluster: group, text: clusterText(group.members) });
    return { state: s, actions };
  }
  if (single) {
    s.announced.add(single.place.id);
    s.lastSpokenAt = now;
    actions.push({ type: "speak", candidate: single, text: announcementText(single, language, units) });
  }
  return { state: s, actions };
}
