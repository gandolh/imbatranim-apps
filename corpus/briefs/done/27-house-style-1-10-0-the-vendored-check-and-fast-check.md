# Task 27: house-style 1.10.0, the vendored check and fast check

**Depends on:** my-personal-skills task 76 (house-style 1.10.0).

**Builder:** Sonnet: a sync, two script lines and two deleted copies.

**Before you start:** run `brief-board guide`.

Filed 2026-12-21 by my-personal-skills' third look at shared code.

## Context

House-style ships the gate scripts every repo copied: `vendor/house-style/bin/check.mjs`, the runner behind
`npm run check`, since 1.4.0, and `vendor/house-style/bin/check-fast.mjs`, the ESLint half of `npm run check:fast`,
from 1.10.0. Repos that synced later versions skipped 1.4.0's switch, so most still call their own copies.

imbatranim-apps on 2026-12-21: house-style 1.9.0 in `vendor/house-style/`;
`check` calls its own `tools/check.mjs`, an older copy of the runner (without the `+` groups that run steps
side by side);
`check:fast` calls its own `tools/check-fast.mjs`, one of the two forms house-style 1.10.0 now ships.

This repo keeps its scripts in `tools/`, not `scripts/`.

## Decisions

All settled. None is open.

- **Sync** with `npm run house-style:sync -- house-style-v1.10.0`; never edit `vendor/house-style/` by hand.
- **`check`** keeps its own list of steps and calls `node vendor/house-style/bin/check.mjs` with them. `tools/check.mjs`
  goes.
- **`check:fast`** keeps its typecheck in front and calls `node vendor/house-style/bin/check-fast.mjs`.
  `tools/check-fast.mjs` goes.
- **References follow:** every other mention of a deleted script outside `corpus/` (the root `CLAUDE.md`, a README,
  docs, knip's `entry`) names the vendored one. Knip's `entry` drops `scripts/*` only if the folder is now empty, and
  an empty folder goes. Done briefs and `log.md` keep their history.
- **Nothing else changes:** no rule, pin or step list, so the gate's result is today's.

## Files you OWN

- `vendor/house-style/` (generated)
- `package.json` (the two scripts)
- `tools/check.mjs` (deleted)
- `tools/check-fast.mjs` (deleted)
- files that name a deleted script, outside `corpus/`
- `corpus/log.md`

## Files you must NOT touch

- Source code, tests, other scripts, other repos

## Steps

1. Sync house-style 1.10.0.
2. Point the scripts at the vendored copies and delete the repo's own.
3. Update the references.
4. `npm run check`; then change one source file, run `npm run check:fast`, and undo the change.

## Acceptance

- [ ] `npm run check` exits 0 and prints the runner's line per step.
- [ ] `npm run check:fast` with one changed file lints that file and exits 0.
- [ ] `tools/check.mjs` and `tools/check-fast.mjs` are gone, and `grep -rnE "tools/check\.mjs|tools/check-fast\.mjs" --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=corpus .` finds nothing.
- [ ] `vendor/house-style/` is 1.10.0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- None: the gate runs on this machine only; nothing deploys.

## Owner decisions

- 2026-12-21, owner: write all the briefs. A brief per repo replaces the plan to let the next sweep carry the switch.

## Outcome

Built in b423194. `vendor/house-style/` is 1.10.0; `check` and `check:fast` call the vendored scripts and the two files in `tools/` are deleted. Full `npm run check` on Node 26.15.0 (nvm exec): exit 0, all five steps ok. `npm run check:fast` with one changed file: exit 0, change undone. The grep in Acceptance finds nothing. **Checks skipped:** none. **Owner steps:** none.
