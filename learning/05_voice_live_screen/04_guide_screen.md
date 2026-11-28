# 04 · The guide screen

## What is about to happen

The `/guide` placeholder becomes the real thing. Two states:

1. **Idle**: a short explanation, any error from the last attempt (for example "Location permission was denied."), and one big **Start guide** button. Tapping it is the user gesture iOS needs for speech, and it asks for location permission.
2. **Running**: black background, white text, nothing small. Top: a mode badge (Driving / Walking / Stopped / Paused, colour-coded) and the speed. Middle: the announcement card. Bottom: the control bar. Two sheets slide up when needed: the cluster picker and the in-guide Nearby list.

```
 ┌───────────────────────────────┐
 │ ● Driving              78 km/h│
 │                               │
 │            ➤ (arrow turned    │
 │               by relDeg)      │
 │           NOW                 │
 │        Karla Caves            │
 │   Ahead on your right · 4.5 km│
 │   India's largest ancient …   │
 │                               │
 │ [   Pause    ] [   Stop   ]   │
 │ [ Repeat ] [ Tell me more ]   │
 │ [🔇] [ −  1.0×  + ] [ हि ]    │
 └───────────────────────────────┘
```

Files: `src/app/guide/page.tsx`, `src/components/guide/{announcement-card,control-bar,cluster-sheet,nearby-sheet}.tsx`, and `src/lib/guide/use-session.ts`, the hook that owns the one `GuideSession` per page and exposes its commands.

## Why

- **The card shows what is being said, else the last thing said, else what is next.** A passenger who missed the sentence can read it; a driver glancing down sees the next place and its arrow before the voice speaks.
- **The arrow is the relative angle, literally.** `rotate(relDeg)` on a north-pointing icon: 0° straight up, −90° pointing left. No separate "left/right" icon logic to get wrong.
- **Quick controls write the same settings rows** as the Settings screen (`updateSetting`): speed stepper, mute, language cycle. The session re-reads settings through a Dexie table hook, so the next utterance uses the new values. One source of truth, as PLAN 7 asked.
- **Pause is the biggest button**, two thirds of the top row; Stop is red and separate so it is not hit by accident. Repeat and Tell me more are disabled until something has been said.
- **The sheets are modal on purpose.** A cluster is a question for the user; the Nearby list only appears when the car is stopped, so covering the card is fine.

## What I learned

- Dexie table hooks (`db.settings.hook("updating", fn)`) return nothing; unsubscribing needs the same function reference passed to `.unsubscribe(fn)`. The first version tried to store a return value and failed to type-check. Both `creating` and `updating` are needed because a setting's first write is a create.
- The running state cannot be seen in the browser pane here: it has no GPS. Sub-task 5.5 adds a demo drive from the sample pack, which also gives Playwright something to assert on.
- `dark` as a class on the guide's root plus explicit black/white colours keeps the guide dark even when the phone is in light mode; a dashboard screen must not be white at night.
