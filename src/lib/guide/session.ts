import type { TravelBuddyDB } from "@/lib/db/schema";
import { getSettings, placesInCells } from "@/lib/db/queries";
import type { Settings } from "@/lib/domain/settings";
import type { AnnouncerAction } from "@/lib/engine/announcer";
import type { Candidate } from "@/lib/engine/candidates";
import { GuideEngine } from "@/lib/engine/guide-engine";
import { distanceM } from "@/lib/engine/geo";
import { fallbackNotice, pickNarration } from "@/lib/i18n/languages";
import { voiceFor } from "@/lib/domain/settings";
import type { RawFix } from "@/lib/engine/tracker";
import { languageByCode } from "@/lib/i18n/languages";
import { useGuideStore, type Announcement } from "@/lib/store/guide-store";
import type { Speaker } from "@/lib/voice/tts";
import type { GeoSource } from "./geo-source";
import { acquireWakeLock, type WakeLockHandle } from "./wake-lock";

// Runs one guide session end to end: fixes in from the GeoSource, decisions
// from the engine, state to the store, words to the Speaker, memory to the
// database. The UI only calls the public methods.

export type SessionDeps = {
  db: TravelBuddyDB;
  speaker: Speaker | null; // null when the browser has no speech: text-only
  geo: GeoSource;
  wakeLock?: () => WakeLockHandle; // injectable for tests
};

export class GuideSession {
  private engine: GuideEngine | null = null;
  private stopGeo: (() => void) | null = null;
  private wake: WakeLockHandle | null = null;
  private settings!: Settings;
  private tripId: number | null = null;
  private lastFix: RawFix | null = null;
  private pathLast: { lat: number; lng: number } | null = null;
  private distanceM = 0;
  private announcedCount = 0;
  private queue: Announcement[] = [];
  private speakingPromise: Promise<void> | null = null;
  private saidFallbackNotice = false; // "no Hindi for this place, here it is in English": once per trip

  constructor(private readonly deps: SessionDeps) {}

  private get store() {
    return useGuideStore.getState();
  }

  async start() {
    const { db, speaker } = this.deps;
    this.store.setSession("starting");
    this.saidFallbackNotice = false;
    this.settings = await getSettings(db);
    // iOS: the first utterance must begin inside the user's tap on Start.
    speaker?.warmUp();
    this.tripId = (await db.trips.add({ startedAt: new Date().toISOString(), distanceKm: 0, announcedCount: 0, path: [] })) as number;
    this.engine = new GuideEngine((cells) => placesInCells(db, cells), this.settings);
    this.wake = (this.deps.wakeLock ?? acquireWakeLock)();
    this.store.start(this.tripId);
    this.stopGeo = this.deps.geo.start(
      (fix) => void this.onFix(fix),
      (message) => this.store.setError(message),
    );
  }

  async stop() {
    this.stopGeo?.();
    this.stopGeo = null;
    this.deps.speaker?.cancel();
    this.queue = [];
    await this.wake?.release();
    this.wake = null;
    if (this.tripId !== null) {
      await this.deps.db.trips.update(this.tripId, {
        endedAt: new Date().toISOString(),
        distanceKm: Math.round(this.distanceM / 100) / 10,
        announcedCount: this.announcedCount,
      });
    }
    this.tripId = null;
    this.engine = null;
    this.store.stop();
  }

  pause() {
    if (this.store.session === "idle" || this.store.session === "paused") return;
    this.deps.speaker?.pause();
    this.store.setSession("paused");
  }

  resume() {
    if (this.store.session !== "paused") return;
    this.store.setSession(this.store.current ? "speaking" : "listening");
    this.deps.speaker?.resume();
    void this.drain();
  }

  /** Say the last announcement again. */
  repeat() {
    const last = this.store.last;
    if (!last) return;
    this.say({ ...last, kind: "repeat", at: Date.now() }, true);
    void this.log(last.placeId, "repeat");
  }

  /** The longer text (teaser, then script) for the last announced place. */
  more() {
    const last = this.store.last ?? this.store.current;
    const c = last?.candidate;
    if (!c) return;
    const { narration: n, lang } = pickNarration(c.place, this.settings.language);
    const text = [n.teaser, this.settings.verbosity === "detailed" ? n.script : ""].filter(Boolean).join(" ") || n.famousFor;
    this.say({ placeId: c.place.id, title: c.place.name, text: this.withFallbackNotice(text, lang), kind: "more", candidate: c, lang, at: Date.now() }, true);
    void this.log(c.place.id, "more");
  }

  /** The user picked one place from a cluster: speak its line now. */
  choose(c: Candidate) {
    this.store.showCluster(null);
    const { narration: n, lang } = pickNarration(c.place, this.settings.language);
    this.say({ placeId: c.place.id, title: c.place.name, text: this.withFallbackNotice(`${c.place.name}. ${n.famousFor}`, lang), kind: "announce", candidate: c, lang, at: Date.now() }, true);
  }

  async refreshSettings() {
    this.settings = await getSettings(this.deps.db);
    this.engine?.updateSettings(this.settings);
  }

  private async onFix(fix: RawFix) {
    if (!this.engine) return;
    this.lastFix = fix;
    const busy = this.store.session === "speaking" || this.queue.length > 0;
    const paused = this.store.session === "paused";
    const r = await this.engine.tick(fix, { busy, paused });
    if (!this.engine) return; // stopped while awaiting
    if (r.estimate) {
      this.store.setEstimate(r.estimate, r.mode);
      if (this.pathLast) this.distanceM += distanceM(this.pathLast, r.estimate);
      if (!this.pathLast || distanceM(this.pathLast, r.estimate) > 100) {
        this.pathLast = { lat: r.estimate.lat, lng: r.estimate.lng };
        if (this.tripId !== null) {
          const trip = await this.deps.db.trips.get(this.tripId);
          if (trip) await this.deps.db.trips.update(this.tripId, { path: [...trip.path, [r.estimate.lng, r.estimate.lat]] });
        }
      }
    }
    this.store.setCandidates(r.candidates);
    if (r.mode !== "stopped" && this.store.nearby) this.store.showNearby(null);
    for (const action of r.actions) this.handle(action);
  }

  private handle(action: AnnouncerAction) {
    switch (action.type) {
      case "speak": {
        this.announcedCount++;
        void this.log(action.candidate.place.id, "announce");
        const { lang } = pickNarration(action.candidate.place, this.settings.language);
        this.say({ placeId: action.candidate.place.id, title: action.candidate.place.name, text: this.withFallbackNotice(action.text, lang), kind: "announce", candidate: action.candidate, lang, at: Date.now() });
        break;
      }
      case "cluster":
        this.announcedCount += action.cluster.members.length;
        for (const m of action.cluster.members) void this.log(m.place.id, "announce");
        this.store.showCluster(action.cluster);
        // The cluster sentence is template English whatever the setting.
        this.say({ placeId: null, title: `${action.cluster.members.length} places ahead`, text: action.text, kind: "cluster", lang: "en", at: Date.now() });
        break;
      case "nearby":
        this.store.showNearby(action.candidates);
        break;
    }
  }

  /** Prefix the one-time notice when the text is English because the pack has no text in the chosen language. */
  private withFallbackNotice(text: string, lang: string): string {
    if (lang === this.settings.language || this.saidFallbackNotice) return text;
    this.saidFallbackNotice = true;
    return `${fallbackNotice(this.settings.language)} ${text}`;
  }

  private say(a: Announcement, interrupt = false) {
    if (interrupt) {
      this.queue = [];
      this.deps.speaker?.cancel();
    }
    this.queue.push(a);
    void this.drain();
  }

  // One utterance at a time; the store's `session` is the busy flag the
  // engine sees on the next fix.
  private async drain() {
    if (this.speakingPromise || this.store.session === "paused") return;
    const next = this.queue.shift();
    if (!next) return;
    this.store.beginSpeaking(next);
    // Voice and language tag follow the text's language, not the setting.
    const langCode = next.lang ?? this.settings.language;
    const lang = languageByCode(langCode).speechLang;
    const speaker = this.deps.speaker;
    this.speakingPromise =
      speaker && !this.settings.muted
        ? speaker.speak(next.text, { lang, voiceURI: voiceFor(this.settings, langCode), rate: this.settings.rate })
        : new Promise((r) => setTimeout(r, Math.min(4_000, 50 * next.text.length))); // text-only: pretend to read
    await this.speakingPromise;
    this.speakingPromise = null;
    if (this.store.session !== "idle") this.store.endSpeaking();
    void this.drain();
  }

  private async log(placeId: string | null, kind: "announce" | "more" | "repeat") {
    if (this.tripId === null || placeId === null) return;
    await this.deps.db.announcedLog.add({ tripId: this.tripId, placeId, at: new Date().toISOString(), kind });
  }
}
