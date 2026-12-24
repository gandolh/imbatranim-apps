# Task 52: The Sheets warning no longer names links

**Drawing:** design/52-the-sheets-warning-no-longer-names-links/, approved 2026-12-25. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 51.

**Builder:** Sonnet: one entry out of the warning's list and its tests, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Once a save keeps the links, the bar on opening is wrong about them: it says "This workbook contains hyperlinks, which
Sheets cannot save." For a workbook that has nothing else to lose, the whole bar and its notification go away.

"hyperlinks" is in the lists of `apps/sheets/src/engine/xlsxScan.ts:12`, `:27`, `:40` and `:63`, and `lossyWarning`
(lines 176-187) makes the sentence from them.

## To draw first

Two files in Sheets, light and dark, today beside the new state:

1. A workbook whose only loss was links: no bar and no notification, and the grid starts where it starts for any other
   file.
2. A workbook with charts and links: "This workbook contains charts, which Sheets cannot save. Saving will write the
   cells and lose it."

## Decisions

All settled. None is open.

- **The feature leaves the list,** as merged cells and frozen panes did when they were kept.
- **The test that every reported loss is a real one stays,** and links join the tests of what survives.
- **Nothing that is saved changes.**

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the lists), `apps/sheets/src/engine/fidelity.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/Sheets.tsx`, `apps/sheets/src/engine/xlsxMapping.ts`

## What to do

1. Move the links of the old fixture from the test of what is lost to the test of what survives, and see it pass
   before the list changes.
2. Take the feature out of the lists.
3. Capture the two files of the drawing.

## Acceptance

- The built page or window is captured beside the pictures in `design/52-the-sheets-warning-no-longer-names-links/`,
  and the outcome names every difference.
- The two captures match the drawing.
- For a workbook without links the warning is word for word the one of today.
- The old fixture, `apps/sheets/src/engine/__fixtures__/fidelity.xlsx`, opened and saved, has its link when openpyxl
  reads it.
- `npm run check` exits 0.
