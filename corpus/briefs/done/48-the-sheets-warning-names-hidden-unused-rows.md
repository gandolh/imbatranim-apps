# Task 48: The Sheets warning names hidden unused rows

**Drawing:** design/48-the-sheets-warning-names-hidden-unused-rows/, approved 2026-12-25. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 47, which changes the same file.

**Builder:** Sonnet: one more entry in the warning's list and its test, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Excel can hide every row that isn't used, so a sheet ends where its content ends. Sheets shows those rows, and a save
drops the setting. The bar that lists what a save will lose doesn't name it.

The setting is `zeroHeight="1"` on the sheet's `sheetFormatPr`. ExcelJS neither reads nor writes it, and Univer has no
word for it. The bar's list is `SHEET_EVIDENCE` in `apps/sheets/src/engine/xlsxScan.ts:59-64`, and `lossyWarning`
(lines 176-187) makes the sentence. Shown by a script on 2026-12-24: such a file opens with no warning. How often a
file has this isn't known. It is rare.

## To draw first

The warning bar over the grid in Sheets, light and dark, for two files:

1. One that has only this setting: "Saving will not preserve this workbook’s hidden unused rows."
2. One that also has charts and filters: "This workbook contains charts, which Sheets cannot save. Saving will write
   the cells and lose it. It will also lose filters and hidden unused rows."

The same sentence comes in the notification on opening. The bar's look, its icon and its X don't change.

## Decisions

All settled. None is open.

- **The new words are "hidden unused rows",** in the group of losses that touch only the view, beside "filters", and
  after it.
- **It is named, not kept.** Keeping it needs the unused rows hidden in the grid and an attribute that ExcelJS can't
  write, and an empty row between two filled ones would be hidden by the saved file.
- **A sheet with `zeroHeight` as "0" or "false" isn't named.** LibreOffice is known to write "false" on every sheet
  (not tried here), so a match on the attribute's name alone would warn about each of its files.
- **Nothing that is saved changes.**

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the list, the label and the order), `apps/sheets/src/engine/fidelity.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/Sheets.tsx`, `apps/sheets/src/engine/xlsxMapping.ts`

## What to do

1. Write a file with openpyxl (`sheet_format.zeroHeight`) and a test that expects the feature. See it fail.
2. Add the feature, its label and its place in the order.
3. Say in `corpus/wiki/sheets-app.md` that it is named and not kept.

## Acceptance

- The built page or window is captured beside the pictures in
  `design/48-the-sheets-warning-names-hidden-unused-rows/`, and the outcome names every difference.
- The two sentences are the drawn ones.
- A file without the setting, or with it as "0" or "false", gets the warning it gets today, word for word. Every test
  of `lossyWarning` passes unchanged.
- The captures of both bars match the drawing.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 48). `hiddenUnusedRows` joins the lists in
`apps/sheets/src/engine/xlsxScan.ts`, after the filters. It counts when a sheet's `sheetFormatPr` has `zeroHeight` as "1"
or "true".

**Beside the drawing.** Both files were captured in light and dark at the drawing's size. The bar, its icon, its X and both
sentences are the drawn ones, and the notification has the same sentence. Two differences, neither in the bar: the
captures show "A1" and "Item" in the formula bar where the drawing's first picture was taken before they came, and the
words of row 1 sit up to one pixel (at double size) from the drawn ones. A file with `zeroHeight="false"` shows no bar.

**Tests.** 7 new ones, on `__fixtures__/hidden-unused-rows.xlsx`, which openpyxl wrote. Three failed before the change (the
sentence for that file alone, the one with charts and filters, and "true"); the others hold what stays: "0", "false" and no
setting aren't named, and the saved file doesn't have it. Every test of `lossyWarning` passes unchanged. Seven rules were
broken one at a time, and each was caught.

**Beyond the files owned:** the fixture, and its line in [test-files.md](../../wiki/test-files.md).

**Checks run:** the tests of Sheets, and the full `npm run check`, which exited 0.
**Checks skipped:** a file from LibreOffice; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
