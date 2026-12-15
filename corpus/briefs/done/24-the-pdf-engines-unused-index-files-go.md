# Task 24: The PDF engine's unused index files go

**Depends on:** nothing.

**Builder:** Sonnet: five files and a config block.

**Before you start:** run `brief-board guide`.

## Context

The PDF engine came from imbatranimOS with five `index.ts` files that only pass other files' exports along. Nothing imports them, here or in the OS, and the unused-code check has had to ignore them since November. Deleting them lets the check cover the whole engine. The owner asked for the leftover lint work on 2026-12-12.

## What is there (checked 2026-12-12)

With the ignore block taken out of `knip.config.js`, knip lists exactly these five as unused, all under `packages/pdfcore-engine/src/`: `adapters/native/index.ts`, `adapters/pdf-lib/index.ts`, `adapters/pdfjs/index.ts`, `api/index.ts` and `model/index.ts`. The package's `exports` point at `index.node.ts`, `index.browser.ts` and `browser/pdf-worker.ts`, none of which imports them.

## Decisions

All settled. None is open.

- **Delete all five.** A folder's files are imported by their own names already.
- **The package's `exports` don't change.**

## Files you OWN

- The five files, the `packages/pdfcore-engine` block in `knip.config.js`
- `corpus/todos/the-rules-and-flags-left-lowered-for-now.md` (its last item goes, so it closes), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `vendor/`, the rest of the engine, the apps

## Acceptance

- `npm run check` passes with the ignore block gone.
- `grep -rn "adapters/native/index\|adapters/pdf-lib/index\|adapters/pdfjs/index" packages --include=*.ts` finds nothing.

## Owner steps

- None. It reaches the OS with the next pin of this repo.

## Outcome

Built in 5697c2b. The five `index.ts` files are deleted and the `packages/pdfcore-engine` block is gone from `knip.config.js`; knip now covers the whole engine and reports nothing. The grep in Acceptance finds nothing. Full `npm run check` on Node 26.15.0 (nvm exec): exit 0, 93 test files, 962 passed and 3 skipped (965), the same count as before. **Checks skipped:** none. **Owner steps:** none.
