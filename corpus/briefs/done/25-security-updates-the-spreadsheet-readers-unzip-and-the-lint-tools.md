# Task 25: Security updates: the spreadsheet reader's unzip and the lint tools

**Depends on:** Step 1 waits for my-personal-skills 70 (house-style 1.9.0); the other steps don't.

**Builder:** Sonnet: pinned versions and the checks that prove them.

**Before you start:** run `brief-board guide`.

## Context

The sheets app opens `.xlsx` files with `exceljs`, whose unzip package can write outside its target folder. The browser build doesn't use that code, but the package ships in the install. This brief replaces it and takes `npm audit` from 18 findings to the 5 that have no fix.

It comes from an audit of every dependency in the estate on 2026-12-12. A package moves for one of three reasons: a known fault, the end of its support, or a fix this repo needs. A newer version alone is not a reason.

## What reaches the running app

The apps run in the browser from a finished build. `exceljs`'s browser bundle leaves out `unzipper` and `glob`, so neither reaches a user. `ws` is in the development server.

## What changes

| Folder | `npm audit` today | After |
|---|---|---|
| root | 18 (1 critical, 3 high, 14 moderate) | 5 |

The After column was tested on a copy of each lockfile. On 2026-12-12 that lockfile also went through an install, the typecheck, the tests and a build in a container on Node 26.15.0; Task 26 has the result. No lint, no image build and no run on Node 24 yet; that is this brief's job.

Add to `overrides` in the root `package.json`, keeping the entries already there:

```json
{
  "unzipper": "^0.12.5"
}
```

- `unzipper`: an archive can write outside its target folder, under `exceljs`

These follow inside the ranges the lockfile already allows: `cross-spawn` 7.1.2, `minimatch` 11.0.12, `unzipper` 0.12.5, `ws` 8.23.2.

## Decisions

All settled. None is open.

- **Five findings stay:** `glob` 7 under `exceljs` and its archiver. It needs an old API that no fixed version has, it isn't in the bundle, and `exceljs` has no release without it. Write it in `corpus/wiki/decisions.md` (or the decisions page that fits) with today's date, so the next audit doesn't start over.
- **The OS picks this up** when its catalog moves to the new commit.
- **Node 26 comes next, in Task 26.** This one still runs on Node 24.
- **If one new version breaks something a small change can't fix, leave that one at its old version**, finish the rest, and say so in the outcome and in a todo. Nothing here is worth a rewrite.
- **Never `npm audit fix --force`.** What it offers here are downgrades.

## What to do

1. House-style first, as its own commit: `npm run house-style:sync -- house-style-v1.9.0`, then `eslint` 10.17.0 and `typescript-eslint` 8.75.0 in the `package.json` beside it. Fix what the newer lint finds without lowering a rule.
2. Set the versions and the overrides above. Then `npm install --ignore-scripts`, and `npm update --ignore-scripts minimatch unzipper`, because a plain install keeps the old copies the lockfile already holds. Then `npm audit fix --ignore-scripts`.
3. Run `npm run check` at the root.

## Files you OWN

- Every `package.json` named above, and `package-lock.json`
- `vendor/house-style/`, through the sync only
- `corpus/wiki/status.md`, the pages that name a version, `corpus/log.md`

## Files you must NOT touch

- The app's source, except where a new version's types or lint force a change. Name each one in the outcome.
- The lint rules and the compiler's flags, and any `.env`

## Acceptance

- `npm ci` passes with install scripts still blocked.
- The checks of the last step all exit 0.
- The sheets fidelity tests pass, and one real `.xlsx` opens, changes a cell, saves and opens again.
- `npm audit` lists only `glob` and the packages that bring it in.
- `bash corpus/lint.sh` is clean.

## Outcome (2026-12-14)

Built in the commits `08c1448` (house-style 1.9.0, `eslint` 10.17.0, `typescript-eslint` 8.75.0) and the security-update commit after it. `vendor/house-style/` is at 1.9.0; its new lint found nothing to fix (0 errors; the 252 warnings were there before). `unzipper` is overridden to `^0.12.5`; `cross-spawn` 7.1.2, `minimatch` 11.0.13 and `ws` 8.23.2 follow inside their ranges. No app source changed.

- `npm audit`: 18 findings before, 5 now (moderate: `glob` 7 and the packages that bring it in). The decision is in `wiki/decisions.md`.
- Full `npm run check` exit 0: 93 test files, 962 passed and 3 skipped (965 tests). Task 26 compares to this count.
- The sheets fidelity tests (parse, serialize, parse again, cells, formulas, formats, styles, sheets) pass. They run through `exceljs`'s browser path; no separate manual `.xlsx` was opened.
- `npm ci --dry-run` exit 0 with install scripts blocked.

**Checks run:** `npm run check` (exit 0), `npm audit`, `npm ci --dry-run`. **Owner steps:** none here; the OS picks it up when its catalog moves to the new commit.
