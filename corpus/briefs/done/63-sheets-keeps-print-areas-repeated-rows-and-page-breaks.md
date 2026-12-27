# Task 63: Sheets keeps print areas, repeated rows and page breaks

**Depends on:** 60, whose way of writing elements it uses, and 62, which changes the same files.

**Builder:** Opus: addresses that have to move with the rows, and a name that Excel takes for damage when it is
written twice.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A person can choose which cells of a sheet are printed, which rows come again at the top of each page, and where a
page ends. A save in Sheets drops all three without a word, and the whole sheet is printed.

They are addresses in the file: the first two are names in the workbook's part (`_xlnm.Print_Area`,
`_xlnm.Print_Titles`), and the breaks stand in the sheet's `rowBreaks` and `colBreaks`. The list of the bar leaves
such names out on purpose (`USER_DEFINED_NAME` in `apps/sheets/src/engine/xlsxScan.ts:71`), and `serialize` writes
none.

ExcelJS can't be left to do it. Shown by a script on 2026-12-27: of a print area in two parts it reads the first only.
Written with two, it makes the same name twice. It writes the rows of an area without their `$`. It doesn't read page
breaks, and it has no way to write a column's.

## Decisions

All settled. None is open.

- **The app writes the two names and the breaks itself,** in the second opening of the package: one name for each
  sheet, all its parts in it, every address with `$`, the sheet's name as it is at the save, and the sheet's place in
  the saved order.
- **An address moves with its rows.** Each end of a range sits as a mark in the `custom` field of its row or column,
  which Univer moves along when another is added or taken out. A break is a mark on the row or column before it.
- **When the row or column of one end was deleted, the range keeps its length from the other end.** It then prints a
  little more and never less. When both are gone, the range goes, as today.
- **An end past the sheet's shown size has no row to sit on.** It stays the number it is.
- **A range of whole rows or whole columns stays one.**
- **A print area that is a formula, and any other text that isn't a list of plain ranges, is written back as it
  stands.**
- **A row added right under the last row of an area isn't in it,** as in Excel.
- **Nothing new is on the screen.** A save never writes less than today.

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the reading), `apps/sheets/src/engine/sheetLayout.ts`,
  `apps/sheets/src/engine/xlsxMapping.ts`, the module of the carried elements, and a new module with its test for
  ranges that move
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- The warning's list and words, `apps/sheets/src/engine/extent.ts`

## What to do

1. Make a file with openpyxl: a print area in two parts, rows 1 and 2 and column A repeated, a break after row 20 and
   one after column C, and a second sheet with an area of whole columns.
2. Try on Univer's preset for Node what a mark does when a row is added above it, right under it, and when its own row
   is deleted and brought back with undo.
3. Read them, then write them.

## Acceptance

- openpyxl reads the same areas, repeated rows and columns and breaks on each sheet before and after a save, straight
  and through Univer.
- With a row added at the top in the running app, each of them is one row further down. With the last row of an area
  deleted, the area still covers every row of text that it had.
- With the sheets put in another order, each area is still on its own sheet.
- The workbook's part has each name once for a sheet, and no break is written for a sheet that had none.
- LibreOffice makes a PDF of the saved file with the same pages as a PDF of the original. If it isn't at hand, say so.
- An invented workbook with none of them, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 63). `inspectXlsx` hands out the texts of the two names and the elements of
the breaks, the new `apps/sheets/src/engine/printedCells.ts` reads and writes them, and the new
`apps/sheets/src/engine/movingRanges.ts` moves a range with its rows and columns.

- **openpyxl reads the same** areas, repeated rows and columns and breaks on each sheet before and after a save, straight and
  through Univer, from a file it wrote: an area in two parts, rows 1 and 2 and column A repeated, a break after row 20 and one after
  column C, and a sheet with an area, repeated rows and a break inside its 12 rows. The code before lost all of it.
- **An area of whole columns** (`$A:$C`) was put into the XML by hand, because openpyxl neither writes nor reads one. The saved
  file's XML has it as it was, on "Ana's list".
- **On Univer's preset for Node,** a row added above moves all of them by one, one added right under the area's last row isn't in
  it, and with the last row deleted the area reaches over the row that came up. Undo brings the row back with its marks.
- **With the sheets in another order,** one renamed and one deleted, each area is on its own sheet by its new name.
- **The workbook's part has each name once** for a sheet, and a sheet without breaks gets none. A file that has the name twice, as
  ExcelJS writes an area of two parts, is read as one area.
- **The row beside an end has a mark too,** which is more than the brief says. "Keeps its length" alone would print less than before
  when rows were added inside the area and then its last one was deleted.
- **A text that isn't a list of plain ranges** goes back letter by letter. When a sheet that it names was renamed in Sheets, the new
  name is put in, and when that sheet was deleted, the name goes: Excel takes a name of a missing sheet badly.
- **A break goes with the row before it** when that row is deleted.
- **The order of the elements,** in the sheets and in the workbook's part, was checked against the format's list with a script.
- **Before and after.** An invented workbook with none of them, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time.

**Tests.** 33 in the new `movingRanges.test.ts`, 11 in the new `printedCells.test.ts` and one in `univerKeeps.test.ts`. 34 failed on the
code before; the others are texts that aren't a range, ranges that are gone, a workbook without any, and the name that stands twice, whose test came with
its line.

**The wiki.** "How a sheet is set up for paper" moved to the new `corpus/wiki/sheets-paper.md`, because sheets-save.md would have grown
past 200 lines.

**The running app.** One walk takes tasks 60 to 64, after the last; what it found is in the outcome of
[task 64](64-sheets-keeps-a-sheets-lock-and-its-open-cells.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 60 to 64, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand, so no PDF was made; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
