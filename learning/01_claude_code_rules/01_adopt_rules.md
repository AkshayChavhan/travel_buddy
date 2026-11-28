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

- No application code. That starts at topic `02_app_scaffold`.

## Recheck after the work

Everything above was created as described. One judgment call: the rules reference three docs under `docs/` that did not exist, so skeletons were created for them rather than leaving the rules pointing at missing files. The task board was pre-filled with the nine PLAN.md phases as topics 03 to 11 so there is a numbered sequence to follow.

## Correction after review

The user did not confirm this doc as-is. Two of the pasted rules did not fit how they want to work: they do not want to be asked before commits, PRs or merges, and they want every big task broken into small commits with descriptions they can learn from. Those changes are described in [02_autonomous_git_small_commits.md](02_autonomous_git_small_commits.md). The original doc said `git init` was left for a separate topic because committing needed permission; that reason no longer holds, so repo initialisation became sub-task 1.3 of this topic instead ([03_init_git_and_remote.md](03_init_git_and_remote.md)).
