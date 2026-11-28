# 01 · The text-to-speech wrapper

## What is about to happen

`src/lib/voice/tts.ts` wraps the browser's Web Speech API in a small class, `Speaker`, with exactly the operations the guide needs (PLAN 5.5 and 5.5.1):

| Method | Purpose |
|--------|---------|
| `listVoices(lang?)` | Installed voices, optionally only those for a language family ("en" matches en-IN and en-US) |
| `speak(text, { lang, voiceURI, rate, onEnd })` | One utterance at a time; a new call cancels the old one; returns a promise that resolves when it ends or is cancelled |
| `pause()` / `resume()` | Native pause/resume, with a fallback for engines where resume does nothing |
| `cancel()` | Stop now |
| `warmUp()` | Speak a silent empty utterance from inside a user gesture, which iOS requires before any later speech |

The class takes the synthesis object and the utterance constructor as parameters, so tests run it against a fake engine (`tests/unit/voice/fake-synth.ts`) that can be told "fire a word boundary at index 14" or "behave like iOS".

```
 speak("On your left: Karla Caves. …")
   │ boundary events: charIndex 0, 3, 8, 14 …   ← Speaker remembers the latest
   ▼
 pause()  ──▶ synth.pause()
 resume() ──▶ synth.resume() + 1.2 s watchdog
                 │ boundary or resume event arrives → fine
                 │ nothing arrives (iOS) → cancel, speak(text.slice(14))  "Karla Caves. …"
```

## Why

- **One wrapper, zero browser calls elsewhere.** The session controller (5.3) and the screen (5.4) talk to `Speaker`; they never touch `window.speechSynthesis`. That keeps them testable and keeps every iOS quirk in one file.
- **The watchdog instead of user-agent sniffing.** Rather than guessing "this is iOS, use the fallback", the wrapper tries the native resume and watches for evidence (a boundary or resume event) within 1.2 s. If none comes, it re-speaks the remainder from the last word boundary. Works wherever pause happens to be broken, not only where we expect it.
- **A promise per utterance** lets the controller write `await speaker.speak(text)` and then mark the store as no longer busy, which is exactly what the announcer's `busy` flag needs.
- **Cancel resolves the promise without `onEnd`**, so "the user pressed Stop" and "the sentence finished" are distinguishable.

## What I learned

- A `boundary` event's `charIndex` is the *start* of the word being spoken. The first version skipped past that word when resuming, dropping "Karla" from "Karla Caves". Resuming from the boundary itself repeats at most one word, which sounds natural; the test for the iOS path caught it.
- `onerror` with `error: "interrupted"` or `"canceled"` fires for our own `cancel()` and must be ignored, otherwise every replacement utterance looks like a failure.
- **Added in 5.5:** an end watchdog. Some engines never fire `end` (headless Chromium, some Android voices after a pause); the utterance is now considered finished after a duration estimated from its length and rate, so the session can never stall on a silent engine.
- Voices are not necessarily loaded when the page opens (Chrome fires `voiceschanged` later). The Settings screen in 5.2 will re-read the list on that event.
