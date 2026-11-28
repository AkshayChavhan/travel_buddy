# 02 · Position smoothing and travel-mode detection

## What is about to happen

Two small modules turn raw GPS into something the guide can trust:

- `tracker.ts` — `PositionTracker.push(fix)` keeps the last five fixes and returns an **estimate**: accuracy-weighted position, a speed (from the device, or from distance over time if the device gives none), and a heading with its source (`device`, `track`, or `none`).
- `mode.ts` — `nextMode(state, speed, now)` is a tiny state machine that decides **stopped / walking / driving** with hysteresis: a new mode must be suggested continuously for a hold time before it is adopted.

```
 speed (km/h)   0        1          8          20                60
                ├────────┼──────────┼──────────┼──────────────────┤
 suggests       stopped   walking    (dead band: keep current)  driving
 hold time      20 s      5 s                                   10 s
```

## Why

- **Hysteresis, because speed is noisy and roads have red lights.** Without it, every traffic stop would flip the guide into "stopped" mode and open the Nearby list on the dashboard. With a 20 s hold a red light is ignored; a real stop (parking at a viewpoint) is detected within half a minute.
- **A dead band from 8 to 20 km/h.** Walking fast, cycling, or crawling in traffic all land here. Rather than guess, the engine keeps whatever mode it was in: a driver in a jam stays in driving mode and keeps getting roadside announcements.
- **Heading from the device only above ~11 km/h.** Phone heading at low speed is compass noise; below that the direction of travel over the last few fixes is more honest. If neither is available (just started, or standing still), the last known heading is kept so a car at a light still "faces" the right way.
- **Accuracy-weighted smoothing.** A single 40 m-accuracy fix 80 m off the road gets a small weight; the estimate moves under 30 m. Fixes worse than 100 m are dropped entirely.
- **Everything is a pure function of (state, sample, time).** The tests drive the mode machine with a synthetic clock, no timers, no mocks.

## What I learned

- Hold times make the machine three-state in practice: `mode`, `candidate`, `candidateSince`. A single blip to another mode sets a candidate; the next normal sample clears it. That is the whole trick, and it reads clearly in the tests ("a 15 s red light does not end driving mode", "a 25 s stop does").
- Deriving heading from the track needs a minimum movement (15 m here). Below that, two fixes a few metres apart point in a random direction.
- The window length (5 fixes) is a trade-off: longer smooths more but lags behind turns. At one fix per second and highway speeds, 5 s of lag is about 100 m, acceptable for "ahead on your left" and revisited if real drives show otherwise.
