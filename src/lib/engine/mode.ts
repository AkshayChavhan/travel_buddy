// Travel-mode detection with hysteresis (PLAN 5.1). Speeds are metres per
// second; the thresholds in km/h from the plan are converted once here.

export type TravelMode = "stopped" | "walking" | "driving";

const KMH = 1 / 3.6;
export const MODE_THRESHOLDS = {
  stoppedBelowMps: 1 * KMH, // < 1 km/h
  walkingBelowMps: 8 * KMH, // 1..8 km/h is clearly walking
  drivingAboveMps: 20 * KMH, // > 20 km/h is clearly driving; 8..20 keeps the previous mode
  stoppedHoldMs: 20_000, // must be slow this long before "stopped"
  drivingHoldMs: 10_000, // must be fast this long before "driving"
  walkingHoldMs: 5_000,
};

export type ModeState = {
  mode: TravelMode;
  candidate: TravelMode | null; // mode the speed currently suggests
  candidateSince: number; // epoch ms when that suggestion began
};

export const initialModeState = (mode: TravelMode = "stopped"): ModeState => ({
  mode,
  candidate: null,
  candidateSince: 0,
});

/** Which mode the raw speed suggests, or null inside the 8..20 km/h dead band. */
export function suggestMode(speedMps: number): TravelMode | null {
  const t = MODE_THRESHOLDS;
  if (speedMps < t.stoppedBelowMps) return "stopped";
  if (speedMps < t.walkingBelowMps) return "walking";
  if (speedMps > t.drivingAboveMps) return "driving";
  return null;
}

const holdFor = (m: TravelMode) =>
  m === "stopped"
    ? MODE_THRESHOLDS.stoppedHoldMs
    : m === "driving"
      ? MODE_THRESHOLDS.drivingHoldMs
      : MODE_THRESHOLDS.walkingHoldMs;

/**
 * Feed one speed sample. The mode only changes after the suggested mode has
 * held for its hold time, so a red light does not flip driving → stopped
 * and GPS jitter while parked does not flip stopped → walking.
 */
export function nextMode(state: ModeState, speedMps: number, now: number): ModeState {
  const suggested = suggestMode(speedMps);
  if (suggested === null || suggested === state.mode) {
    // Dead band or agreement: drop any pending change.
    return state.candidate === null ? state : { ...state, candidate: null, candidateSince: 0 };
  }
  if (state.candidate !== suggested) {
    return { ...state, candidate: suggested, candidateSince: now };
  }
  if (now - state.candidateSince >= holdFor(suggested)) {
    return { mode: suggested, candidate: null, candidateSince: 0 };
  }
  return state;
}
