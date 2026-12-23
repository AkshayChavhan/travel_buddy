import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { upsertPlaces } from "@/lib/db/queries";
import { parseGpx, routeToFixes, stationaryFixes } from "@/lib/engine/replay";
import { GuideSession } from "@/lib/guide/session";
import { manualGeoSource } from "@/lib/guide/geo-source";
import { useGuideStore } from "@/lib/store/guide-store";
import { Speaker } from "@/lib/voice/tts";
import { samplePlaces } from "@/lib/demo/sample-pack";
import { FakeSynth, FakeUtterance, voice } from "../voice/fake-synth";

const route = parseGpx(readFileSync(new URL("../../fixtures/pune-lonavala.gpx", import.meta.url), "utf8"));
const Utter = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance;
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("GuideSession", () => {
  let db: TravelBuddyDB;
  let synth: FakeSynth;
  let geo: ReturnType<typeof manualGeoSource>;
  let session: GuideSession;
  let wakeReleased = 0;

  beforeEach(async () => {
    db = new TravelBuddyDB(`session-${Math.random()}`);
    await upsertPlaces(db, samplePlaces);
    synth = new FakeSynth();
    geo = manualGeoSource();
    wakeReleased = 0;
    session = new GuideSession({
      db,
      speaker: new Speaker(synth, Utter, { setTimeout, clearTimeout }),
      geo: geo.source,
      wakeLock: () => ({ release: async () => void wakeReleased++ }),
    });
    useGuideStore.getState().stop();
  });
  afterEach(async () => {
    await session.stop();
    await db.delete();
  });

  // Feed fixes one by one, letting the engine's async tick settle, and let
  // each utterance "finish" after a few fixes so the queue keeps moving.
  async function drive(fixes: Iterable<ReturnType<typeof routeToFixes>[number]>) {
    let sinceSpeak = 0;
    for (const f of fixes) {
      geo.emit(f);
      await flush();
      await flush();
      if (synth.current) {
        if (++sinceSpeak >= 5) {
          synth.fire.end();
          sinceSpeak = 0;
          await flush();
        }
      }
    }
  }

  it("start creates a trip, warms the voice, takes the wake lock and listens", async () => {
    await session.start();
    const s = useGuideStore.getState();
    expect(s.session).toBe("listening");
    expect(s.tripId).not.toBeNull();
    expect(await db.trips.count()).toBe(1);
    expect(synth.spoken[0].text).toBe(""); // warm-up
    expect(geo.active).toBe(true);
  });

  it("a drive speaks announcements, logs them, and stop closes the trip", async () => {
    await session.start();
    await drive(routeToFixes(route, { speedKmh: 80, hz: 1 }).filter((_, i) => i % 2 === 0)); // every 2 s
    const spoken = synth.spoken.map((u) => u.text).filter(Boolean);
    expect(spoken.some((t) => t.includes("Karla Caves"))).toBe(true);
    expect(spoken.some((t) => t.startsWith("Several places"))).toBe(true);
    expect(useGuideStore.getState().mode).toBe("driving");
    const logged = await db.announcedLog.toArray();
    expect(logged.length).toBeGreaterThanOrEqual(5);
    expect(new Set(logged.map((l) => l.placeId)).size).toBe(logged.length); // each once
    await session.stop();
    const trip = (await db.trips.toArray())[0];
    expect(trip.endedAt).toBeTruthy();
    expect(trip.distanceKm).toBeGreaterThan(40);
    expect(trip.announcedCount).toBe(logged.length);
    expect(trip.path.length).toBeGreaterThan(50);
    expect(wakeReleased).toBe(1);
    expect(useGuideStore.getState().session).toBe("idle");
  });

  it("in Hindi with an English-only pack: English voice, and the fallback notice exactly once per trip", async () => {
    await db.settings.put({ key: "language", value: "hi" });
    await db.settings.put({ key: "voiceByLang", value: { hi: "hi-voice", en: "en-voice" } });
    synth.voices = [voice("hi-voice", "Lekha", "hi-IN"), voice("en-voice", "Rishi", "en-IN")];
    await session.start();
    await drive(routeToFixes(route, { speedKmh: 80, hz: 1 }).filter((_, i) => i % 2 === 0));
    const places = synth.spoken.filter((u) => u.text && !u.text.startsWith("Several places"));
    expect(places.length).toBeGreaterThanOrEqual(2);
    const notices = places.filter((u) => u.text.startsWith("This place has no Hindi narration yet"));
    expect(notices).toHaveLength(1);
    expect(places[0]).toBe(notices[0]);
    // The text is English, so the English tag and the English voice are used, not Hindi's.
    for (const u of places) {
      expect(u.lang).toBe("en-IN");
      expect(u.voice?.voiceURI).toBe("en-voice");
    }
  });

  it("cluster shows a picker; choosing speaks that place", async () => {
    await session.start();
    await drive(routeToFixes(route.slice(0, 8), { speedKmh: 80 }).filter((_, i) => i % 2 === 0));
    const cluster = useGuideStore.getState().cluster;
    expect(cluster).not.toBeNull();
    expect(cluster!.members.length).toBeGreaterThanOrEqual(3);
    session.choose(cluster!.members[1]);
    await flush();
    expect(synth.current?.text).toContain(cluster!.members[1].place.name);
    expect(useGuideStore.getState().cluster).toBeNull();
  });

  it("repeat and tell-me-more use the last announcement", async () => {
    await session.start();
    await drive(routeToFixes(route.slice(0, 6), { speedKmh: 80 }).filter((_, i) => i % 2 === 0));
    const last = useGuideStore.getState().last ?? useGuideStore.getState().current;
    expect(last).not.toBeNull();
    session.repeat();
    await flush();
    expect(synth.current?.text).toBe(last!.text);
    session.more();
    await flush();
    expect(synth.current?.text).not.toBe(last!.text);
    expect(synth.current?.text.length).toBeGreaterThan(10);
    const kinds = (await db.announcedLog.toArray()).map((l) => l.kind);
    expect(kinds).toEqual(expect.arrayContaining(["announce", "repeat", "more"]));
  });

  it("pause stops speech and the engine; resume continues", async () => {
    await session.start();
    const fixes = routeToFixes(route.slice(4, 7), { speedKmh: 80 }).filter((_, i) => i % 2 === 0);
    await drive(fixes.slice(0, 40));
    session.pause();
    expect(useGuideStore.getState().session).toBe("paused");
    expect(synth.paused || synth.current === null).toBe(true);
    const before = synth.spoken.length;
    await drive(fixes.slice(40, 80));
    expect(synth.spoken.length).toBe(before); // nothing new while paused
    session.resume();
    expect(useGuideStore.getState().session).not.toBe("paused");
  });

  it("stopping at Lonavala fills the Nearby list", async () => {
    await session.start();
    const toTown = routeToFixes(route.slice(0, 8), { speedKmh: 60 }).filter((_, i) => i % 2 === 0);
    await drive(toTown);
    const last = toTown[toTown.length - 1];
    await drive(stationaryFixes(last, 30, last.at + 1000, last.headingDeg));
    const s = useGuideStore.getState();
    expect(s.mode).toBe("stopped");
    expect(s.nearby?.map((c) => c.place.name)).toEqual(expect.arrayContaining(["Lonavala Lake", "Maganlal Chikki"]));
  });
});
