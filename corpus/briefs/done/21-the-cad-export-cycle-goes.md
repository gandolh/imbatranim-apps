# Task 21: The CAD export's import cycle goes and the cycle rule is an error again

**Depends on:** nothing.

**Builder:** Sonnet 5.5.

**Before you start:** run `brief-board guide` ([corpus/CLAUDE.md](../../CLAUDE.md)).

Promoted 2026-12-11 from the `.dependency-cruiser.cjs` item of [the rules and flags left lowered for now](../../todos/the-rules-and-flags-left-lowered-for-now.md).

## Context

`.dependency-cruiser.cjs` lowers `no-circular` to a warning for one cycle: `apps/cad/src/engine/export/job.ts` imports `./run` (a dynamic `import("./run")` at line 23, the no-Worker fallback) and `run.ts` imports the type `ExportRequest` from `./job` (line 2). `ExportKind` and `ExportRequest` are defined in `job.ts` (lines 3 and 5) and also imported from there by `export.worker.ts`, `shell/useCadFile.tsx` and `ui/Toolbar.tsx`. The cycle is type-only on `run.ts`'s side.

## Decisions

All settled, none open.

- Controller, 2026-12-09: move the two types to a third module beside them, `apps/cad/src/engine/export/types.ts`, and remove the lowered entry. Type-only move, no behaviour change.
- Controller: if the cycle turned out to be a value import, break it the same way. It is not: `run.ts` takes a type only.
- Controller: depcruise must report zero cycles repo-wide with the entry gone. If another cycle exists, keep a narrowed entry for it and list it in the todo.
- The knip item in the same todo waits on an engine cleanup and stays open.
- No walk: nothing a user sees changes.

## What to do

1. Add `types.ts` holding `ExportKind` and `ExportRequest` (it imports `DocumentInit` as a type). `job.ts`, `run.ts`, `export.worker.ts`, `useCadFile.tsx` and `Toolbar.tsx` import the types from it; `job.ts` keeps `exportRequest` and `exportInWorker`.
2. Remove the `no-circular` entry from `.dependency-cruiser.cjs` (the rule comes back from the vendored house-style preset as an error).
3. Close the todo's `.dependency-cruiser.cjs` item by linking this brief; the todo stays `status: open` for the knip item.

## Files you OWN

- `apps/cad/src/engine/export/` (`types.ts` new, `job.ts`, `run.ts`, `export.worker.ts`), `apps/cad/src/shell/useCadFile.tsx`, `apps/cad/src/ui/Toolbar.tsx`, `.dependency-cruiser.cjs`.
- Corpus: the todo, `log.md`, `wiki/status.md` if it has a line to change.

## Acceptance

- [ ] `depcruise` reports 0 violations, no warnings; `.dependency-cruiser.cjs` has no `forbidden` override.
- [ ] `npm run typecheck`, CAD's existing tests unchanged and passing, `npm run check` exit 0, `bash corpus/lint.sh` OK.
- [ ] End move `done` or `ready_for_deploy` by whether a deploy would ship different code (module layout only changes the bundle's chunk contents, not its behaviour).

## Owner steps

None.

## Outcome (2026-12-11)

Built in `38bc72b`, local on `main`, not pushed. `ExportKind` and `ExportRequest` moved from `job.ts` to `apps/cad/src/engine/export/types.ts`; `job.ts`, `run.ts`, `export.worker.ts`, `useCadFile.tsx` and `Toolbar.tsx` import them from there. The cycle was type-only. `.dependency-cruiser.cjs` no longer overrides `no-circular`; `depcruise` reports no violations across 468 modules, so no other cycle existed. CAD's tests pass unchanged (91 passed, 2 skipped); `npm run check` exit 0. Ended in `done`, not `ready_for_deploy`: only module layout changed, a deploy would ship the same behaviour.
