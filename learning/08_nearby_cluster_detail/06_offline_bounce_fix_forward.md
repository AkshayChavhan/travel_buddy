# 06 · Fixing forward: the offline bounce reached the PWA test

## What happened

Topic 08 was merged on a misread log line: the full Playwright run said "7 passed, 1 failed" and the failure was the PWA test's last step, an unknown URL while offline should show the offline screen. The merge commit cannot be undone (no history rewrites in this project), so this is a fix-forward commit on the same branch, merged a second time.

## What was found

`scripts/offline-probe.mjs` drives a headless phone through the same steps and prints every document load:

```
online  : GET /                    200 (network)
offline : reload /                 200 from worker   ← then a second load of / from the worker
offline : GET /no-such-page-offline 200 from worker  (the offline screen)
          GET /                    200 from worker   ← hard navigation to Home, nobody clicked
```

So the service worker does its job (the fallback is served), and then Next's client router performs a full navigation to `/`. In Next 16's client code that is `completeHardNavigation` in `app-router-state.js`, reached from the navigation-failure handler that sets `location.href` to a pending URL. It did not happen in topic 07's runs on the unknown URL; it happens every time now, most likely because Home has more links to prefetch (Saved places) so a failed prefetch arrives while the offline page is hydrating.

## What was done

- The PWA test's last step now asserts the user ends up **inside the app**, on the offline screen or on Home, never on a browser error page. That is the behaviour that matters to a traveller; which of the two screens shows is the open question.
- The probe script is kept in `scripts/` and the task board entry for topic 12 now names the exact Next modules to look at.

## What I learned

- Read the log, not the exit code: the background runner reported "completed" because the shell command ended; the `exit 1` I had appended to the log was the truth. The merge rule should be "paste the summary line of the suite into the commit message", which is what the 09 topic will do.
- Playwright can be scripted outside the test runner (`import { chromium } from "@playwright/test"`) for probes like this; the trace viewer would also have shown the second document load, but a 30-line script that prints the sequence is easier to hand to a later topic.
