# 02 · Autonomous git loop and small commits

## What is about to happen

The git rules in `CLAUDE.md` change in two ways.

1. **No more asking.** The original rules said "never commit without asking first". The user has asked for the opposite: Claude should commit, push, open the PR and merge it without checking in. Only destructive actions (force push, history rewrite, deleting things the user made) still require an explicit ask.
2. **Small commits with a story.** Every topic is split into sub-tasks before work begins, each sub-task becomes exactly one commit, and each commit message carries a short body explaining what changed and why. PRs are merged with a merge commit, never squashed, so those small commits survive in `main`.

The task board changes shape to match: `docs/TASKS.md` now has one section per topic with numbered sub-tasks (1.1, 1.2, ...) instead of one row per phase.

## Why

The user's goal is to read the history later and learn how the app was built. A single large commit per phase hides the reasoning; twenty small commits each saying "added X because Y" is a tutorial. Removing the permission step matters because the user is not watching in real time, and a loop that stops to ask would stall the whole project.

## How the pieces fit

```
 topic branch  01_claude_code_rules
   ├─ commit 1.1  rules + docs skeleton
   ├─ commit 1.2  autonomous git, small commits     ← this doc
   └─ commit 1.3  git init, remote, first PR
 PR → main (merge commit, all three commits kept)
```

## What I learned

The original rule 3 ("ask the user to confirm the doc") conflicts with an unattended loop. It was reworded: the doc is still rechecked against reality after the work, but the user reviews after the merge and sends corrections, which get folded in immediately. The learning doc for sub-task 1.1 got exactly such a correction section.
