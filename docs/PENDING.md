# Pending

Things that only the user can provide or decide. Work never stops for these: a placeholder, stub or default is used and the row is added here. The user resolves the row when convenient; the follow-up commit that removes the placeholder is linked in the last column.

Status values: `Open`, `Resolved`.

| # | Added | Topic | What is needed | Why | How to resolve | Done meanwhile | Status / follow-up |
|---|-------|-------|----------------|-----|----------------|----------------|--------------------|
| | | | | | | | |

## How to resolve an environment variable

Copy `.env.example` to `.env`, fill the value, never commit `.env` (it is in `.gitignore`). For hosted deployments the same keys go into the host's environment settings. Each `.env.example` entry has a one-line comment saying where to get the value.
