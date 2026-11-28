import { beforeEach, describe, expect, it } from "vitest";
import { useGuideStore } from "@/lib/store/guide-store";

const a = (placeId: string) => ({ placeId, text: `about ${placeId}`, kind: "announce" as const, at: 1 });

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
    s.enqueue(a("fort"));
    s.beginSpeaking(useGuideStore.getState().queue[0]);
    expect(useGuideStore.getState().session).toBe("speaking");
    expect(useGuideStore.getState().queue).toHaveLength(0);
    useGuideStore.getState().endSpeaking();
    expect(useGuideStore.getState().session).toBe("listening");
    expect(useGuideStore.getState().last?.placeId).toBe("fort");
  });

  it("pause holds and resume returns to listening; pause does nothing when idle", () => {
    useGuideStore.getState().pause();
    expect(useGuideStore.getState().session).toBe("idle");
    useGuideStore.getState().start(1);
    useGuideStore.getState().pause();
    expect(useGuideStore.getState().session).toBe("paused");
    useGuideStore.getState().resume();
    expect(useGuideStore.getState().session).toBe("listening");
  });

  it("stop clears everything", () => {
    const s = useGuideStore.getState();
    s.start(1);
    s.enqueue(a("x"));
    s.setMode("driving");
    s.stop();
    const after = useGuideStore.getState();
    expect(after).toMatchObject({ session: "idle", mode: "stopped", queue: [], tripId: null });
  });
});
