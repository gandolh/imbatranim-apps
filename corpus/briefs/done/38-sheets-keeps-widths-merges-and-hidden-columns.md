# Task 38: Sheets keeps widths, merges and hidden columns

**Depends on:** [task 36](36-sheets-saves-every-cell-as-it-is-shown.md), which changes the same file.

**Builder:** Sonnet: one mapping in both directions and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

Sheets forgets how a workbook is laid out. Every column opens at the same width, so long text is cut and a tidy table
looks broken. Columns, rows and sheets that were hidden are shown. After a save the file has lost all of it, for every
program that opens it.

Seen on 2026-12-23 in the running app, with an `.xlsx` whose column A is 32 wide, row 3 is 40 high and column F is
hidden:

- It opens with every column at the same width, and the hidden column F shows its text.
- No warning is shown, on opening or on saving.
- The saved file has no widths, no heights and no hidden column. A merge made in Sheets itself, over A14 to C14, is
  not in the file either.

`parse` in `apps/sheets/src/engine/xlsxMapping.ts:165-187` reads only a sheet's name and cells, and `serialize` (lines
272-296) writes only those. The warning in `apps/sheets/src/engine/xlsxScan.ts` names merged cells and frozen panes
when the opened file has them. It never names widths, heights or hidden parts, and it can't know about a merge made
after opening.

One more step is missing. Widen a column, save, then undo: the width goes back on the screen, but Save stays off and
closing the window doesn't ask. `onCommandExecuted` in `apps/sheets/src/engine/univer.ts:74-79` counts only commands
that start with `sheet.command.`, and undoing a width runs none. Undoing a typed value does count.

Univer and ExcelJS both hold all of this, so nothing has to be invented.

## Decisions

All settled. None is open.

- **These are read and written:** column widths, row heights, hidden rows, hidden columns, hidden sheets, merged cells
  and frozen panes.
- **Widths convert at 7 pixels a character unit**, which is Excel's own measure for its default font. Heights convert
  at 96 pixels to 72 points.
- **A row that Univer sizes by itself is written without a height**, so other programs can still fit it. A height
  found in the file counts as set.
- **Only columns and rows inside the sheet's shown size are read.** Files often give one width to all 16,384 columns.
- **At least one sheet stays visible.** If a file says that all are hidden, the first is shown.
- **An undo or a redo counts as an edit**, whatever it takes back.
- **Merged cells and frozen panes leave the warning**, because they are kept now. The rest of the list stays, and so
  does the test that every loss is reported.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `xlsxScan.ts`, `extent.ts`, `fidelity.test.ts` and its fixtures
- `onCommandExecuted` in `apps/sheets/src/engine/univer.ts`, and `univer.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- The cell writers from 36, `csv.ts`

## What to do

1. Write a failing round-trip test: a file with each of the seven, parsed, serialized and read again with ExcelJS.
2. Read them in `parse` into `columnData`, `rowData`, `mergeData`, `freeze` and `hidden`. Let `extent.ts` count merged
   ranges.
3. Write them in `serialize`. Merge after the cells are written, so the first cell's value stays.
4. Take the two features out of `xlsxScan.ts`, and change the test in `fidelity.test.ts:123` that expects a merge to
   be dropped.
5. Count `univer.command.undo` and `univer.command.redo` as edits.
6. Walk it once in a browser: open the fixture, widen a column, hide a row, merge three cells, save, reload.

## Acceptance

- The fixture opens with its widths, heights, merges, frozen panes and hidden parts as in the file.
- Parsed and serialized without an edit, all seven are the same in the new file. Widths are within one pixel.
- A merge, a width and a hidden row made in Sheets are there after a save and a reload.
- The warning no longer names merged cells or frozen panes.
- After a save, undoing a width change turns Save on again.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-23, in the commit whose subject ends in (brief 38). `engine/sheetLayout.ts` reads and writes the seven, and
the two features are out of the warning. The tests are in `sheetLayout.test.ts`, built with ExcelJS instead of a binary
fixture; `fidelity.test.ts` checks the merge and the frozen header of the old fixture.

Decided while building:

- An undo or a redo counts when it takes something back, seen by the mutations it runs. The bare command also fires on
  Ctrl+Z in a workbook nobody touched, and closing it would then have asked to save.
- A sheet's own default column width counts as the width of every shown column. Google Sheets writes one.
- When the first sheet is hidden, the file says which sheet is open, and that sheet's rows are the ones fitted first.

Every new test failed first, and 29 rules were broken once and caught. Walked in headless Chromium with a file openpyxl
wrote: opened, saved untouched, then a wider column, a higher row, a hidden row, a merge and frozen panes, saved and
opened again. All of it was read back with openpyxl: heights, merges, panes and hidden parts the same, widths within
half a pixel.

**Checks run:** `npm run check:fast` and the tests of `apps/sheets`; `npm run check`, exit 0, on the tree with briefs 36
and 38.
**Checks skipped:** a walk in the OS; Excel and LibreOffice, which weren't at hand.
**Owner steps:** the apps' release.
