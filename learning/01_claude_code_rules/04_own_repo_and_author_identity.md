# 04 · Own repository and author identity

## What is about to happen

Three corrections from the user after reviewing topic 01:

1. The code lives in **their** repository, `https://github.com/AkshayChavhan/travel_buddy.git`, not the one created under the GitHub CLI's logged-in account.
2. Every commit is authored and committed as `Akshay Chavhan <akshaychavhan676@gmail.com>`.
3. **No AI co-author.** The `Co-Authored-By: Claude ...` trailer is removed from all existing commits and banned by the rules going forward. The PR footer crediting the tool goes too.
4. No collaborators are added to the repo. Pushes use the user's own login.

## How

```
 git config user.name / user.email        pin identity in .git/config (repo-local, not global)
 git filter-branch --msg-filter            delete the trailer line from every message
 git filter-branch --env-filter            set author + committer to the user on every commit
 reflog expire + gc                        drop the old commit objects
 CLAUDE.md                                 rule 4 → user-only authorship; rule 5 → remote + no collaborators
 git remote set-url origin <new repo>      point at the user's repo
 git push origin main                      first push, repo was empty so nothing is overwritten
```

## Why rewrite instead of just changing the rule

The user wants to read the history later. Four commits with an AI trailer and a merge commit authored by a GitHub noreply address would contradict the rule in the same history that states it. Rewriting is safe here because the new remote was empty: no one else had the old hashes, and the old repository under the other account is left as it was.

## What I learned

- `git filter-branch` is deprecated in favour of `git filter-repo`, but it ships with Apple Git and needs no install, so it is the right tool for a five-commit rewrite. `FILTER_BRANCH_SQUELCH_WARNING=1` silences the deprecation notice.
- `--msg-filter` output should be piped through `git stripspace`, otherwise deleting the last line leaves a trailing blank line in the message.
- GitHub's merge button authors the merge commit with the account's `noreply` address, so the `--env-filter` pass was needed even though every other commit already had the right email.
- The topic name `01_claude_code_rules` still appears in commit subjects. That is the name of the topic, not an attribution, and stays.
