"use client";

import { useEffect, useState } from "react";
import { Speaker, type VoiceInfo } from "./tts";

// One Speaker per page. Created lazily so server rendering never touches
// window, and shared so Settings' "Test voice" and the guide use the same
// engine state (one utterance at a time).
let instance: Speaker | null | undefined;
export function getSpeaker(): Speaker | null {
  if (instance === undefined) instance = Speaker.fromWindow();
  return instance;
}

/** Installed voices for a language family; updates when the browser finishes loading them. */
export function useVoices(lang: string): VoiceInfo[] {
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  useEffect(() => {
    const speaker = getSpeaker();
    if (!speaker) return;
    const read = () => setVoices(speaker.listVoices(lang));
    read();
    // Chrome populates the list asynchronously and announces it with this event.
    window.speechSynthesis.addEventListener("voiceschanged", read);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", read);
  }, [lang]);
  return voices;
}
