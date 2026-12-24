# Task 44: Sheets keeps error values and the look of empty cells

**Depends on:** 43, which changes the same reader.

**Builder:** Sonnet: one more kind of value and one changed loop, with tests on files another library wrote.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Three things vanish when Sheets opens a workbook, and the next save takes them out of the file. An error that no
formula made, such as `#N/A` typed to mark a gap, opens as an empty cell. A cell with a fill or a border and no value
loses both. A merged cell keeps the border of its first cell only.

All in `apps/sheets/src/engine/xlsxMapping.ts`, shown by a script on 2026-12-24 with a file that openpyxl wrote:

- ExcelJS gives such an error as `{ error: "#N/A" }`, which falls through to `return {}` at line 191. A formula that
  asked `ISNA` of that cell then says FALSE.
- `eachRow({ includeEmpty: false })` and `eachCell({ includeEmpty: false })` (lines 214-215) skip empty cells, and a
  row that has nothing but empty cells, whatever they look like.
- A merged cell's other cells are only counted (lines 216-219). Excel keeps the right and bottom border of the merge
  on them, and Univer draws a merge's border from the same cells.

One more, on the way out: a formula whose result is an error is saved with that error as text (`t="str"`, line 359).
Another program that reads the saved results sees a word where Excel had an error.

## Decisions

All settled. None is open.

- **An error cell opens as its word and remembers that it is an error,** in the cell's `custom` field. Univer's
  formula engine already takes the word for an error, so `ISNA` is right. Checked by script: `custom` stays when a
  person types in the cell or inserts a row above, and goes when the cell is cleared.
- **On saving, a cell with that mark and one of Excel's seven error words is written as an error.** The words: `#N/A`,
  `#REF!`, `#NAME?`, `#DIV/0!`, `#NULL!`, `#VALUE!`, `#NUM!`. A text cell that says `#N/A` stays text, as today.
- **A formula's result that is one of the seven is written as an error too.** `#SPILL!` and `#CALC!` stay as today:
  ExcelJS has no form for them.
- **The reader goes over the cells that the file has,** with `findRow` and `findCell`, and takes an empty one when it
  has a style. `includeEmpty: true` would make cells the file doesn't have.
- **A merged cell's other cells give only their border.** Their values are never read, as today.
- **An empty cell with a style counts for the sheet's size,** as a value does, so it can't fall outside the grid.
- **A save never writes less than today:** no value, formula or format that is kept now changes.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `apps/sheets/src/engine/xlsxMapping.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/csv.ts`, `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/engine/sheetLayout.ts`

## What to do

1. Reproduce each loss first, with a file from ExcelJS or openpyxl: an error value, `=ISNA()` of it, a row of filled
   empty cells, a bordered empty cell, and a merge of three cells with a border all round.
2. Read them, then write the two kinds of error.
3. Move the three from "Still lost on opening" in `corpus/wiki/sheets-app.md` to what is kept, and say what `custom`
   holds.

## Acceptance

- Opened and saved without an edit, the file from step 1 read with openpyxl has the error as an error (`data_type` is
  "e"), the fills and borders of the empty cells, and the border on all three merged cells.
- `=1/0` is saved with `t="e"`, and a text cell with the word `#N/A` is still text after a save.
- "does not smear a merged value across the cells it spanned" passes unchanged.
- One capture in a browser: the merged cell has its border on all four sides and the filled empty cells are filled.
- A sheet with one filled empty cell in row 1,048,576 opens. The outcome note has the time, beside the 1.6 to 2.1 s
  that the wiki page gives for a sheet of that height.
- On a copy of an invented workbook with values, formulas, formats, widths, heights, merges and hidden parts, a save
  from before the change and one from after it, both read with openpyxl, differ only in those things.
- `npm run check` exits 0.
