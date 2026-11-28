# 03 · Initialise git and the GitHub remote

## What is about to happen

The folder becomes a git repository with the branch layout the rules require, gets a GitHub remote, and the first topic goes through the full loop end to end: three small commits on the topic branch, a PR against `main`, a merge commit.

Steps, in order:

```
 git init -b main                       empty main branch
 .gitignore                             node, next, env, OS files (ahead of the Next.js scaffold)
 git commit  "repo root"                an empty first commit on main so the topic branch has a base
 git checkout -b 01_claude_code_rules   topic branch
 commit 1.1  CLAUDE.md, PLAN.md, docs skeleton, learning doc 01
 commit 1.2  rule change, TASKS split, learning doc 02, flow/architecture updates
 commit 1.3  .gitignore, learning doc 03, TASKS 1.3 Done
 gh repo create travel-buddy --private  remote, push main and the topic branch
 gh pr create                           PR with sub-task list and doc links
 gh pr merge --merge --delete-branch    merge commit into main
```

## Why this order

- `main` needs at least one commit before a PR can target it, hence the empty root commit.
- The three commits are built from files that already exist on disk. To keep history honest about what each sub-task changed, each commit stages only its own files, so the commits read like the work happened step by step.
- The repository is created **private**. Nothing here is secret, but it is the safe default; the user can flip it to public on GitHub.
- `.gitignore` arrives now rather than with the Next.js scaffold so the very first `create-next-app` run cannot accidentally commit `node_modules`.

## What I learned

- **Rebuilding honest history from a finished folder.** All the files already existed in their final form when the repo was created. To make commit 1.1 show the rules as originally pasted and commit 1.2 show the change, the final versions were copied aside, the earlier versions were rewritten onto disk for commit 1.1, then the final versions were copied back for commit 1.2. The diff between the two commits is therefore the real change, not a reconstruction after the fact. This is more work than one big commit, which is exactly why small commits are a rule and not a habit.
- **The root commit is not a sub-task.** `main` needed one commit to exist as a PR target, so it got an empty commit using this doc's prefix. It is the only commit that does not map to a file change.
- **`gh repo create --source=. --remote=origin`** both creates the repository and wires the remote in one step; the two `git push -u` calls then publish `main` and the topic branch. The PR was opened right after that, before sub-task 1.3 was committed, so the PR description could be written once and the last commit simply landed on it.
- **Repository link (superseded):** the repo was first created as a private repo under a different GitHub account and then moved to the user's own repo in sub-task 1.4, see [04_own_repo_and_author_identity.md](04_own_repo_and_author_identity.md).
