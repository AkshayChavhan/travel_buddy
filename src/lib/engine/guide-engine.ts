import type { Place } from "@/lib/domain/place";
import type { Settings } from "@/lib/domain/settings";
import { initialAnnouncerState, planAnnouncements, type AnnouncerAction, type AnnouncerState } from "./announcer";
import { cellsToQuery, searchAreaFor, selectCandidates, type Candidate } from "./candidates";
import { CLUSTER_EPS_M } from "./cluster";
import { distanceM } from "./geo";
import { initialModeState, nextMode, type ModeState, type TravelMode } from "./mode";
import { PositionTracker, type Estimate, type RawFix } from "./tracker";

// Ties the pieces together: fix in, actions out. No browser APIs, so the
// same class runs in the app (fed by watchPosition) and in tests (fed by a
// replayed route). The caller supplies the place lookup, usually IndexedDB.

export type PlaceSource = (cells: string[]) => Promise<Place[]>;

export type EngineStatus = {
  busy: boolean; // speech in progress
  paused: boolean;
};

export type TickResult = {
  estimate: Estimate | null;
  mode: TravelMode;
  candidates: Candidate[];
  actions: AnnouncerAction[];
};

const MIN_QUERY_INTERVAL_MS = 2_000;
const MIN_QUERY_MOVE_M = 50;
// Places this far beyond the lookahead are fetched and grouped but not yet
// announced, so the first member of a cluster is not spoken alone before the
// rest come into range.
const HALO_M = CLUSTER_EPS_M + 200;

export class GuideEngine {
  private tracker = new PositionTracker();
  private modeState: ModeState = initialModeState();
  private announcer: AnnouncerState = initialAnnouncerState();
  private lastQueryAt = Number.NEGATIVE_INFINITY;
  private lastQueryPos: { lat: number; lng: number } | null = null;
  private lastCandidates: Candidate[] = [];

  constructor(
    private readonly source: PlaceSource,
    private settings: Settings,
  ) {}

  updateSettings(settings: Settings) {
    this.settings = settings;
  }

  /** Restore the "already announced" memory, e.g. after a reload mid-trip. */
  restoreAnnounced(placeIds: Iterable<string>) {
    this.announcer = { ...this.announcer, announced: new Set(placeIds) };
  }

  get mode(): TravelMode {
    return this.modeState.mode;
  }

  async tick(fix: RawFix, status: EngineStatus): Promise<TickResult> {
    const estimate = this.tracker.push(fix);
    if (!estimate) return { estimate: null, mode: this.mode, candidates: this.lastCandidates, actions: [] };

    this.modeState = nextMode(this.modeState, estimate.speedMps, fix.at);
    const mode = this.modeState.mode;
    const area = searchAreaFor(mode, estimate.speedMps, this.settings.lookaheadKm);
    const haloArea = area.aheadM > 0 ? { ...area, aheadM: area.aheadM + HALO_M } : area;

    // The database is asked at most every 2 s or 50 m; in between, the last
    // rows are re-filtered against the fresh position, which is cheap.
    const moved = this.lastQueryPos ? distanceM(this.lastQueryPos, estimate) : Infinity;
    if (fix.at - this.lastQueryAt >= MIN_QUERY_INTERVAL_MS || moved >= MIN_QUERY_MOVE_M) {
      const rows = await this.source(cellsToQuery(estimate, estimate.headingDeg, haloArea));
      this.lastQueryAt = fix.at;
      this.lastQueryPos = { lat: estimate.lat, lng: estimate.lng };
      this.lastRows = rows;
    }
    let candidates = selectCandidates(this.lastRows, estimate, estimate.headingDeg, haloArea);
    if (this.settings.categories.length > 0) {
      candidates = candidates.filter((c) => this.settings.categories.includes(c.place.category));
    }
    this.lastCandidates = candidates;

    const { state, actions } = planAnnouncements(this.announcer, {
      now: fix.at,
      mode,
      candidates,
      busy: status.busy,
      paused: status.paused,
      onPause: this.settings.onPause,
      language: this.settings.language,
      units: this.settings.units,
      withinM: area.aheadM > 0 ? area.aheadM : undefined,
    });
    this.announcer = state;
    return { estimate, mode, candidates, actions };
  }

  private lastRows: Place[] = [];
}
