# Task 54: An array with one result keeps its value in every cell

**Depends on:** 50, whose code it changes.

**Builder:** Opus: what a save writes into a person's workbook.

**Before you start:** run `brief-board guide`.

Filed 2026-12-25 after task 50 was checked. Task 50 isn't released yet, so no workbook has met this. Line numbers are from
that day.

## Context

In Excel somebody can enter one formula over several cells at once. When it has a single result, as `{=SUM(A1:A3)}` over
`C1:C3` has, Excel shows that result in all three.

Before task 50 a save in Sheets kept the numbers in `C2` and `C3`. Since task 50 it doesn't. On opening, their values are
taken out of the workbook and handed to the formula engine (`takeSpilledValues`, `apps/sheets/src/engine/arrays.ts:51`).
The engine finds one result, so it gives the cells nothing. On saving, the formula gets a range of one cell (`putArrays`,
line 120), and `C2` and `C3` are empty, in the window and in the file. The page `corpus/wiki/sheets-save.md` calls it a
known gap.

**A save must not write less than it did.** That rule stands above task 50's own choice.

Excel has two kinds of arrays, and only one of them does this. An array entered over a fixed range repeats a single result.
A newer, spilling one doesn't: it has as many cells as it has results. In the file both have `t="array"`, and the spilling
one also has a `cm` attribute on its cell. ExcelJS drops `cm`, but the app reads the sheet's XML itself before ExcelJS does
(`apps/sheets/src/engine/xlsxScan.ts`).

## Decisions

All settled. None is open.

- **The file says which kind it is.** The scan tells which array cells have no `cm`, and the cell carries that mark beside
  its `ref`. A file whose cells can't be told apart counts as fixed.
- **A fixed array with one result is saved over its whole range,** with the result in every cell of it. If a cell of the
  range has something of its own, everything stays as task 50 left it: no range is written over it.
- **A spilling array with one result stays an array of one cell,** as task 50 decided. A `FILTER` that shrank to one row
  must not appear in every cell of its old range.
- **The window shows the result in every cell too,** as Excel does and as Sheets did when it opened such a file before.
  The cells are written after the engine's first answer, and again when the result changes, outside the undo history. If
  Univer has no way to write them without an undo step, or a write of them makes the formula say `#SPILL!`, the window stays
  as it is, the file is mended all the same, and the outcome says so.
- **A CSV gets what the window shows,** in every cell of the range.
- **An array with several results isn't touched by this,** nor one that gives an error.

## Files you OWN

- `apps/sheets/src/engine/arrays.ts`, `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/engine/xlsxMapping.ts`,
  `apps/sheets/src/engine/univer.ts`, and the tests beside them
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/engine/links.ts`, the list of the warning, `vendor/`

## What to do

1. A workbook made with openpyxl: `{=SUM(A1:A3)}` over `C1:C3`, the same over a row, a fixed array with three equal
   results, and one written by hand as a spilling array (`cm` with its metadata part). A test that opens and saves it fails today:
   `C2` and `C3` are empty.
2. The mark from the scan, then the range and the values on saving.
3. The window.
4. The known gap in `corpus/wiki/sheets-save.md` goes, or says what is left of it.

## Acceptance

- openpyxl reads `ArrayFormula` over `C1:C3` with the sum in all three cells, after a save without an edit, after `A2` was
  changed, and after a row was added above.
- The spilling array with one result is an array of one cell.
- A number typed into `C2` is in the saved file, with no range over it.
- Task 50's tests pass unchanged, except one that states the gap.
- A workbook without arrays is byte for byte the same in every part except the time in `docProps/core.xml`.
- `npm run check` exits 0. No Excel is at hand: say so.
