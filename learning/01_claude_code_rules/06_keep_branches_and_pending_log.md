# 06 · Keep every branch, never stop for what only the user can give

## What is about to happen

Two more working rules from the user, both aimed at letting the work run unattended while keeping it reviewable:

1. **Branches are never deleted.** Until now the topic branch was deleted after merge. From here on every branch stays, local and remote, so the user can check out `03_app_scaffold` months later and see that topic alone. The two branches already deleted (`01_claude_code_rules`, `02_plan_refinement`) are restored on the remote from their last commits, which still exist in `main`'s history.
2. **A pending log instead of a stop.** When a sub-task needs something only the user can provide, such as an API key, a hosting account, or a product decision with no sensible default, the need goes into `docs/PENDING.md` with what, why, how to resolve, and what placeholder was used meanwhile. Work continues. The user clears the rows at their own pace.

```
 sub-task needs X that only the user has
            │
            ▼
   add row to docs/PENDING.md ──▶ use .env.example placeholder / stub / mock / flag
            │
            ▼
   finish and test the sub-task with the placeholder
            │
            ▼
   user fills X later ──▶ follow-up commit removes the placeholder, row → Resolved
```

## Why

The user is not watching in real time. A loop that halts on "please give me a Mapbox key" could sit idle for days. Logging the gap and building around it keeps momentum and still leaves a clear, single place to see what is owed. Keeping branches costs nothing in git and preserves each topic as a self-contained story.

## Changes made

- `CLAUDE.md`: new sub-rule under task rule 3 (pending log), branch rule 4 no longer deletes the branch, new branch rule 5 (never delete), destructive list now includes any branch deletion.
- `docs/PENDING.md`: created, empty table plus a note on how to resolve environment variables.
- `docs/PROJECT_FLOW.md`: task loop shows the pending step and the kept branch.
- Remote branches `01_claude_code_rules` and `02_plan_refinement` restored from commits `67e4ec1` and `604c5d3`.

## What I learned

- A deleted branch is only a deleted label. The commits were still reachable from `main`, so `git push origin <sha>:refs/heads/<name>` brings the branch back exactly as it was. Nothing was lost by the earlier deletions; only the convenience of the name.
- This rule change lives in topic 01 again rather than a new topic number, because it is a rule change and topic 01 is where the rules live. The branch was recreated from `main` so it carries everything merged since.
