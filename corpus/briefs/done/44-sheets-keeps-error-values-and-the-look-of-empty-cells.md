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

## Outcome

Built 2026-12-24, in the commit whose subject ends in (brief 44), all of it in `engine/xlsxMapping.ts`. An error keeps
`custom: { error: true }`; the reader goes over the rows and cells the file has.

An error word outside Excel's seven that a file holds as a value, `#SPILL!` for one, opens as that word and is saved as
text. Before, the cell was lost.

**Tests.** 11 failed first. 14 rules were broken once each and caught.

**Read back with openpyxl,** invented workbooks saved by the code from before and by this one, each saved straight and
through Univer:

- One with values, formulas, formats, widths, heights, merges and hidden parts, and task 43's coloured one: nothing differs,
  and every part is the same byte for byte but the time in `docProps/core.xml`.
- One with the things of this task: 11 of 22 facts differ. `#N/A` is there as an error, five filled empty cells, one empty
  cell with a border, one with a font and one with a number format are there, and the merge has its right border.

In the saved XML the merge's three cells have a style each. After a walk in the browser, `=ISNA()` of the error is TRUE,
`=1/0` has `t="e"`, and the text cell `#N/A` is still text.

**In a browser** the merged cell has its border on all four sides, and the filled empty cells are filled.

**One filled empty cell in row 1,048,576** opens and can be reached. From "Loading spreadsheet" to the grid it took 2.5 to
3.3 s in five runs and 5.4 s in one; a value in that same cell, which has always sized the sheet, took 2.0 to 2.7 s in three.
That is with React's development build and a busy laptop (load 11 to 19), so it doesn't compare with the wiki page's 1.6 to
2.1 s.

**Checks run:** `npm run check:fast` and the tests of `apps/sheets`. The full `npm run check` runs once for this run's
tasks, at its end; the last one's outcome has the result.
**Checks skipped:** a walk in the OS; Excel, which wasn't at hand.
**Owner steps:** the apps' release.
