# Task 47: A formula in a cell with a link stays a formula

**Depends on:** 46, which changes the same files.

**Builder:** Sonnet: one more part taken out of the XML before ExcelJS reads it, and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A cell that has both a formula and a link loses the formula when Sheets opens the file. Its last result stays as a
fixed number, or nothing at all when the file has no saved result, and the next save writes it like that. The warning
names the links and says nothing of the formula.

It happens inside ExcelJS: when it meets a link for a cell, it turns the cell into its "hyperlink" kind and drops the
formula before `cellValueToUniver` in `apps/sheets/src/engine/xlsxMapping.ts:172-194` sees it. Shown by a script on
2026-12-24: `=1+1` with a link opens as the number 2, and as no cell at all from a file that openpyxl wrote. With the
links taken out of the sheet's XML first, the same file opens with `=1+1`.

The todo wanted the warning to name this. With the repair nothing is left to name.

## Decisions

All settled. None is open.

- **`inspectXlsx` takes the `hyperlinks` element out of each sheet before ExcelJS gets the file,** in the step that
  already takes out the drawings (`apps/sheets/src/engine/xlsxScan.ts:151-156`).
- **The scan for the warning runs before that, as today,** so links are still named and the words don't change.
- **A file without links and without drawings isn't packed again.** The early return at line 133 now asks for both.
- **The text of a linked cell opens as today:** plain text, a number, or rich text, because the cell itself holds
  them. The two branches for ExcelJS's link kind (`apps/sheets/src/engine/xlsxMapping.ts:188-189`) then have nothing
  to do and go.
- **The link's address isn't kept here.** 51 does that.
- **A save never writes less than today:** every linked cell keeps its value, and one with a formula gets the formula
  back.

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (`inspectXlsx`), `apps/sheets/src/engine/xlsxMapping.ts` (the two branches)
- `apps/sheets/src/engine/fidelity.test.ts`, `apps/sheets/src/engine/xlsxMapping.test.ts`, `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- The list of features and the words of the warning in `apps/sheets/src/engine/xlsxScan.ts`

## What to do

1. Reproduce it first with a file from openpyxl: a formula, a word, a number, a date and a cell with two styles, each
   with a link. ExcelJS can't write a formula with a link.
2. Take the element out, and drop the two branches.
3. Take the line from "Still lost on opening" in `corpus/wiki/sheets-app.md`.

## Acceptance

- The file from step 1 opens with the formula, and with the same words, number, date and styles as before the change.
- Opened and saved, openpyxl reads the formula in that cell.
- The warning for the file reads as it does today, word for word.
- "is byte-stable for a workbook that needs no stripping" passes unchanged.
- On a copy of an invented workbook with links and without formulas under them, a save from before the change and one
  from after it, both read with openpyxl, are the same.
- `npm run check` exits 0.
