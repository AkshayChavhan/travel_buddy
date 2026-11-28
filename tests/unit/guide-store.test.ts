import { beforeEach, describe, expect, it } from "vitest";
import { useGuideStore, type Announcement } from "@/lib/store/guide-store";

const a = (placeId: string): Announcement => ({ placeId, title: placeId, text: `about ${placeId}`, kind: "announce", at: 1 });

describe("guide store state machine", () => {
  beforeEach(() => useGuideStore.getState().stop());

  it("starts idle and moves to listening on start", () => {
    expect(useGuideStore.getState().session).toBe("idle");
    useGuideStore.getState().start(7);
    expect(useGuideStore.getState().session).toBe("listening");
    expect(useGuideStore.getState().tripId).toBe(7);
  });

  it("speaking then ending remembers the last announcement for Repeat", () => {
    const s = useGuideStore.getState();
    s.start(1);
    s.beginSpeaking(a("fort"));
    expect(useGuideStore.getState().session).toBe("speaking");
    expect(useGuideStore.getState().current?.placeId).toBe("fort");
    useGuideStore.getState().endSpeaking();
    expect(useGuideStore.getState().session).toBe("listening");
    expect(useGuideStore.getState().current).toBeNull();
    expect(useGuideStore.getState().last?.placeId).toBe("fort");
  });

  it("while paused, speech ending keeps the session paused", () => {
    const s = useGuideStore.getState();
    s.start(1);
    s.beginSpeaking(a("x"));
    s.setSession("paused");
    useGuideStore.getState().endSpeaking();
    expect(useGuideStore.getState().session).toBe("paused");
  });

  it("stop clears everything", () => {
    const s = useGuideStore.getState();
    s.start(1);
    s.beginSpeaking(a("x"));
    s.showNearby([]);
    s.setError("boom");
    s.stop();
    expect(useGuideStore.getState()).toMatchObject({ session: "idle", mode: "stopped", current: null, nearby: null, tripId: null, error: null });
  });
});
