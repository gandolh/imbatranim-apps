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
