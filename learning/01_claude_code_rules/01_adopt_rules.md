# 01 · Adopt the CLAUDE.md rules

## What is about to happen

The project gets its working rules before any code exists. A `CLAUDE.md` file at the repo root tells Claude Code (and any human reading it) how every task must be done here: write a short learning doc first, do the work, recheck the doc, update the task board, and keep the architecture and flow docs honest. It also sets the git and branch conventions.

The rules were written for an earlier project called papermind and are reused here with only the project name and the example topic names changed.

## Why

The stated goal of this project is to learn to build to a high engineering standard, and the documentation trail is treated as part of the product. Putting the rules in place first means the very first task (this one) already follows them, so there is no "we will document it later" debt.

## What gets created

```
travel-buddy/
├── CLAUDE.md                     ← the rules
├── PLAN.md                       ← product plan (already existed)
├── docs/
│   ├── TASKS.md                  ← task board, one row per task, seeded from PLAN.md phases
│   ├── ARCHITECTURE.md           ← what is actually built (currently: nothing) + decision log
│   └── PROJECT_FLOW.md           ← the task loop diagram + planned runtime data flow
└── learning/
    └── 01_claude_code_rules/
        └── 01_adopt_rules.md     ← this file
```

## What is deliberately not done

- No `git init`. The git rules say never commit without asking, and initialising the repo and creating `main` is its own topic (`02_repo_setup`) so it gets its own learning doc.
- No application code. That starts at topic `03_app_scaffold`.

## Recheck after the work

Everything above was created as described. One judgment call: the rules reference three docs under `docs/` that did not exist, so skeletons were created for them rather than leaving the rules pointing at missing files. The task board was pre-filled with the nine PLAN.md phases as topics 03 to 11 so there is a numbered sequence to follow.
