"use client";

import { Info, Minus, Pause, Play, Plus, Repeat, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { updateSetting } from "@/lib/db/hooks";
import type { Settings } from "@/lib/domain/settings";
import { LANGUAGES, languageByCode } from "@/lib/i18n/languages";
import type { SessionState } from "@/lib/store/guide-store";

// Big buttons at the bottom of the guide screen (PLAN 5.5.1). Every target is
// at least 56 px tall so it can be hit without looking.
export function ControlBar({
  session, settings, canRepeat, onPause, onResume, onStop, onRepeat, onMore,
}: {
  session: SessionState;
  settings: Settings;
  canRepeat: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRepeat: () => void;
  onMore: () => void;
}) {
  const paused = session === "paused";
  const lang = languageByCode(settings.language);
  const nextLang = () => {
    const i = LANGUAGES.findIndex((l) => l.code === lang.code);
    void updateSetting("language", LANGUAGES[(i + 1) % LANGUAGES.length].code);
  };
  const step = (d: number) => void updateSetting("rate", Math.round(Math.min(1.5, Math.max(0.7, settings.rate + d)) * 10) / 10);

  return (
    <div className="flex flex-col gap-3 px-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
      <div className="grid grid-cols-3 gap-3">
        <Button size="xl" variant="secondary" onClick={paused ? onResume : onPause} aria-label={paused ? "Resume" : "Pause"} className="col-span-2 text-xl">
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />} {paused ? "Resume" : "Pause"}
        </Button>
        <Button size="xl" variant="destructive" onClick={onStop} aria-label="Stop guide" className="text-xl">
          <Square aria-hidden /> Stop
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button size="xl" variant="outline" onClick={onRepeat} disabled={!canRepeat} aria-label="Repeat">
          <Repeat aria-hidden /> Repeat
        </Button>
        <Button size="xl" variant="outline" onClick={onMore} disabled={!canRepeat} aria-label="Tell me more">
          <Info aria-hidden /> Tell me more
        </Button>
      </div>
      <div className="grid grid-cols-4 gap-3">
        <Button size="icon-xl" variant="ghost" onClick={() => void updateSetting("muted", !settings.muted)} aria-label={settings.muted ? "Unmute" : "Mute"} aria-pressed={settings.muted}>
          {settings.muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
        </Button>
        <div className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-white/5">
          <Button size="icon-xl" variant="ghost" onClick={() => step(-0.1)} aria-label="Slower">
            <Minus aria-hidden />
          </Button>
          <span className="w-14 text-center text-lg tabular-nums" aria-label="Speech speed">
            {settings.rate.toFixed(1)}×
          </span>
          <Button size="icon-xl" variant="ghost" onClick={() => step(0.1)} aria-label="Faster">
            <Plus aria-hidden />
          </Button>
        </div>
        <Button size="icon-xl" variant="ghost" onClick={nextLang} aria-label={`Language: ${lang.label}. Tap to change`} className="text-lg font-semibold">
          {lang.nativeLabel.slice(0, 2)}
        </Button>
      </div>
    </div>
  );
}
