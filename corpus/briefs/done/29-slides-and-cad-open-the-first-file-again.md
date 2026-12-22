# Task 29: Slides and CAD open the first file again

**Depends on:** none.

**Builder:** Opus: it is about which file a save writes to.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

You open A, save it as B, and open A again. The window shows A.

The kit remembers the file a window was opened with and ignores the same file a second time. Slides and CAD load only
when that value changes, so nothing happens. In Slides it goes further:
`apps/slides/src/shell/useDeckFile.tsx:218-235` points the window back at A while B's content stays loaded. Ctrl+S
then says that A changed outside the app, and "Overwrite" writes B's slides over A. New followed by Open A also brings
back edits that were just discarded. In CAD (`apps/cad/src/shell/useCadFile.tsx:283-286`) nothing happens at all. Read
in the code, not run. PDF has the right answer in `apps/pdf/src/Pdf.tsx:89-97`.

## Decisions

All settled. None is open.

- **As in PDF:** when the picked file is the one the window was opened with, the app loads it again itself, by raising
  `reloadKey`.
- **The question about unsaved changes comes first**, as today.
- **The vendored kit copy isn't edited.** The kit's rule is right for the intents it was made for.
- **Sheets and Docs are checked for the same path** and repaired here if they have it.

## Files you OWN

- `apps/slides/src/shell/useDeckFile.tsx`, `apps/cad/src/shell/useCadFile.tsx`, their tests, and the same hook in
  Sheets and Docs if step 1 finds it

## Files you must NOT touch

- Any vendored folder, `apps/pdf/`

## What to do

1. Write the test in each app: open A, Save As B, open A. Then New, open A.
2. Compare the pick with the first file and reload.

## Acceptance

- Each time the window shows A's content from the disk, and a save afterwards writes A without a warning.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-22, in the commit whose subject ends in (brief 29). When the picked file is the one the window was started
with, Slides and CAD raise `reloadKey` themselves, as PDF does.

- **New, then open A, in Slides:** a new presentation counts as unsaved from the start, so A opens in another window, as
  before. Once the new one is saved, A opens in the same window without the edits that were discarded.
- **A save on its way** could do the same harm, and still would have with the reload alone. Open or New during a Save As
  gave the next file B's name, so its first save went over B. Now a write that ends late changes neither the name nor the
  version of what is open by then, and a read waits for a write that is under way.
- **Slides drops the deck it closes.** Before, a file that couldn't be opened in between brought the last deck back under
  A's name.
- **Sheets had it in one place:** a file refused for its first bytes and picked again, once it was repaired, stayed
  refused. It is read again now. Docs refuses by name only, so it has nothing to repair.
- **Docs and Sheets have no Open** in a window with a file. A second file gets a window of its own, because every Office
  app is `multiInstance` in the descriptor; a line in `osBuild.test.ts` keeps it so.

**Relies on** the kit's `openFile` returning the pick, and on `readWithVersion`, both in protocol 2. If a later kit does
announce the same file twice, it is read twice and nothing else changes.

**Deviations:** the parts about a save on its way, `osBuild.test.ts`, and `docs/user-flows.md`, which described this
fault, go beyond the files the brief lists.

**Checks run:** `npm run check` exit 0. Each new test in Slides, CAD and Sheets was seen to fail without its part of the
fix, except two that hold what was already so: Slides keeps unsaved work in its window, and Sheets asks before it saves
over a workbook another window saved. **Checks skipped:** a walk in the OS. **Owner steps:** the apps' release.
