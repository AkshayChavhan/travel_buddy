# 01 · Voice controls and settings in the plan

## What is about to happen

After reading a plain-language walkthrough of how the app will work, the user asked for controls that were missing from the plan: change language, change speech speed, and repeat, pause or stop the guide. `PLAN.md` gets these in five places so nothing is implied only once:

1. Two new user stories (U9 playback control, U10 speed and language).
2. A new section 5.5.1 with the guide session as a small state machine (Idle, Listening, Speaking, Paused) and a table of controls: Pause/Resume, Stop, Repeat, Tell me more, Speed, Language, Mute.
3. The Guide screen description now has a bottom control bar with large buttons; the Settings screen lists the same values.
4. Phase 2 of the delivery plan grows by a day to cover the controls.
5. A new risk row: `speechSynthesis.pause()` is unreliable on iOS Safari, with the workaround.

```
 Guide screen                      Settings screen
 ┌───────────────────────┐         ┌────────────────────────┐
 │  next place card      │         │ language    [Hindi  ▾] │
 │  ...                  │         │ voice       [Lekha  ▾] │
 ├───────────────────────┤         │ speed       0.7 ─●─ 1.5│
 │ [Pause] [Stop] [Rpt]  │  ◀────▶ │ on pause    hold / drop│
 │ [More] [Mute] 1.0x हि │  same   │ verbosity   brief/full │
 └───────────────────────┘  table  └────────────────────────┘
```

## Why

A driving guide that cannot be silenced or repeated quickly is unsafe and annoying. The controls have to be in the plan now because they shape the voice module: a state machine with a queue, not a fire-and-forget `speak()` call. Speed and language also decide what the pack must contain (text per language) and what the settings table must store, which touches Phase 0 and Phase 3.

## What I learned

- Pause is the hard one. The Web Speech API has `pause()` and `resume()`, but iOS Safari often ignores pause or restarts the sentence on resume. The plan therefore treats Pause as "cancel, remember where we were, re-speak the rest" using the `onboundary` word events, with the native pause as the happy path.
- A quick control on the live screen and a setting on the Settings page must be the same stored value, otherwise the two drift and the user is confused about which one "wins". The plan states this explicitly.
- This became its own topic (`02_plan_refinement`) rather than a note on topic 01, so plan changes requested after review have a home and later topics shift by one number. The task board was renumbered accordingly.
