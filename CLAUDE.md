# CLAUDE.md — travel-buddy

This project exists to learn how to build things to a high engineering standard — the documentation trail matters as much as the code. The user will read the commits, PRs and learning docs later to understand how everything was built, so every step must be small and explained.

## Rules for every task

1. Before starting a topic, split it into small sub-tasks in [docs/TASKS.md](docs/TASKS.md). Each sub-task should be one coherent change that ends in one commit (roughly 15 to 60 minutes of work, never a whole phase at once).
2. Before starting a sub-task, write/update a learning doc at `learning/NN_topic/MM_description.md`, where `NN_topic` is numbered in the order topics were first introduced (e.g. `01_claude_code_rules`, `02_plan_refinement`, `03_app_scaffold`, ...) and `MM_description.md` numbers docs within that topic. Explain what's about to happen and why. Keep it short, plain language, add a diagram if it helps.
3. Do the work. Add short comments in the code where a reader would otherwise wonder "why this way?". Do not comment the obvious.
   - **Never stop for something only the user can provide.** If a sub-task needs an environment variable, API key, account, hosted service, payment, or a decision that has no sensible default, add a row to [docs/PENDING.md](docs/PENDING.md) (what is needed, why, how the user resolves it, what was done meanwhile) and keep going. Use a placeholder in `.env.example`, a stub, a mock, or a feature flag so the rest of the work can be finished and tested. When the user resolves a row, mark it `Resolved` and remove the placeholder in a follow-up commit.
4. After finishing, recheck the doc against what actually happened, update it if it drifted, and record anything surprising in a "What I learned" section. Do not wait for the user to confirm; they review the merged PRs and learning docs later and may send corrections, which get folded in immediately.
5. Update [docs/TASKS.md](docs/TASKS.md): move the sub-task's status to `Done`.
6. Keep [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PROJECT_FLOW.md](docs/PROJECT_FLOW.md) current whenever a task changes the system's structure or how data moves through it.

See [docs/PROJECT_FLOW.md](docs/PROJECT_FLOW.md) for the full picture of this loop. The product plan lives in [PLAN.md](PLAN.md).

## Git rules

1. Commit, push, open the PR and merge it yourself. Do not ask the user for permission at any of these steps; they have asked to be left out of the git loop. The one exception is anything destructive (force push, history rewrite, any branch deletion, deleting files the user created), which still needs an explicit ask.
2. One commit per sub-task. Small commits, each one reviewable on its own. Never bundle unrelated changes.
3. Commit message format: subject line is the related learning doc's path, with `/` replaced by `_` and the `.md` dropped, followed by a ten-word-or-less description. Then a blank line and a body of 2 to 6 plain-language sentences saying what changed and why, written for someone learning from the history. Example for a doc at `learning/01_claude_code_rules/01_adopt_rules.md`:

```
01_claude_code_rules_01_adopt_rules_add working rules and docs skeleton

Adds CLAUDE.md with the task loop and git conventions, plus empty
docs/TASKS.md, ARCHITECTURE.md and PROJECT_FLOW.md so the rules have
somewhere to point. No application code yet; that starts in topic 02.
```

4. Commits are authored and committed by the user only: `Akshay Chavhan <akshaychavhan676@gmail.com>`, pinned in the repo's local git config. No `Co-Authored-By` trailer and no AI attribution of any kind in commit messages or PR descriptions.

## Branch rules

1. One branch per topic. Before starting work on a new topic, create a new branch off `main`, named after the topic itself, in order, e.g. `01_claude_code_rules`, `02_plan_refinement`, `03_app_scaffold`, ...
2. Do all of that topic's work and commits on that branch (per the commit message format above). Push after every commit so the remote always has the latest.
3. Open the PR early. Create the PR against `main` with `gh pr create` after the first commit of the topic, with a description that lists the sub-tasks and links the learning docs. Keep the description updated as sub-tasks land.
4. Merge when the topic is done. When every sub-task of the topic is `Done` and its docs are rechecked, merge **locally** so the merge commit carries the user's identity (GitHub's merge button authors it with a noreply address): `git checkout main && git pull && git merge --no-ff <topic-branch> && git push origin main`. GitHub marks the PR merged on its own. Never squash: the individual small commits must survive in `main` history for learning.
5. **Never delete branches**, local or remote, merged or not. Every topic branch stays so the user can check it out later and see the topic on its own.
6. Remote is `https://github.com/AkshayChavhan/travel_buddy.git` (`origin`). No collaborators are added to it; pushes use the user's own GitHub login.
