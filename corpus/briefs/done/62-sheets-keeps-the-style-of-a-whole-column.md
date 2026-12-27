# Task 62: Sheets keeps the style of a whole column or row

**Depends on:** 61, whose key in a cell's style it uses.

**Builder:** Opus: a column's style reaches every cell of it, and ExcelJS paints over cells when it is set the wrong
way.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

In Excel somebody can format a whole column: a fill, a number format, or "not locked" for the cells people fill in.
Sheets reads the cells that the file has and not the column, so a save drops the style of every cell that is still
empty.

`readLayout` and `writeLayout` in `apps/sheets/src/engine/sheetLayout.ts:42-80` and `:126-158` take a column's width,
its hiding and its group. Shown by a script on 2026-12-27 with a file from openpyxl: a filled column and one with a
number format lose both. ExcelJS alone keeps a column's style. It loses a row's when the row has neither cells nor a
height.

## Decisions

All settled. None is open.

- **The style sits in the column's or row's `custom` field as `style`,** in the form a cell's style has in Univer, the
  app's own key included. It moves with the column when another is added before it.
- **It isn't given to Univer as the column's style.** Univer would then paint cells that the file says are plain. The
  window looks as today.
- **On saving, a cell that has no style of its own and wasn't in the file takes the column's or the row's,** as Excel
  does, the row's first. A plain cell that the file has in such a column gets a mark in its style on opening, `plain`
  under the app's own key, so that it stays plain.
- **Only a column or row with a style gets any of this,** so an ordinary workbook doesn't change.
- **The ExcelJS column gets its style as one finished object, after the cells are written.** Setting its fill or font
  one by one goes over every cell of the column.
- **A styled row without cells gets the height it is shown with,** as a grouped one does.
- **Only columns and rows inside the sheet's shown size are read,** as with widths: a file often formats all 16,384
  columns at once.
- **A save never writes less than today.**

## Files you OWN

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/xlsxMapping.ts`, and their tests
- the wiki page that holds Sheets' layout

## Files you must NOT touch

- `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/engine/links.ts`

## What to do

1. Make a file with openpyxl: a filled column with two filled cells, one plain cell and the rest empty; a column with
   a number format; a column that is not locked; a filled row without cells.
2. Read the styles, then write them.
3. Try the rule for a new cell on Univer's preset for Node: type into an empty cell of the filled column.

## Acceptance

- openpyxl reads the same style on each column and on the row before and after a save, straight and through Univer,
  and the plain cell is still plain.
- A number typed in the running app into the column with the number format has that format in the saved file.
- With a column added before it, the style is one column further.
- A capture of the opened file is the same before and after the change.
- An invented workbook with none of them, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 62). `readLayout` in `apps/sheets/src/engine/sheetLayout.ts` puts the style
of a column or row into its `custom` field as `style`, `writeLayout` gives it back to ExcelJS as one object, and the new
`apps/sheets/src/engine/styledLines.ts` marks the cells that the file has in such a column or row.

- **openpyxl reads the same style** on each column and on the row, and the same look in every cell, before and after a save,
  straight and through Univer, from a file it wrote: a filled column with two filled cells, a plain one and a bold one on white, a
  column with a number format, one that is hatched, one that is not locked, and a filled row without cells. The code before lost
  all five.
- **A cell typed later takes the look of its row, else of its column,** a number typed into the column with the number format too.
- **With a column added before it,** the style is one column further, and with a row added above, a row's is one row further.
- **The mark `plain` is on every cell that the file has there,** and not only on the plain ones, which is more than the brief says.
  A cell typed later may have a style of its own: Sheets gives one to a typed "5%", and a person may make it bold. As in Excel it
  then takes the column's look under its own. A bold cell that the file has on white must not, and nothing else tells the two apart.
  A cell whose own fill a person takes away stays without one.
- **An empty cell that the file has plain** in such a column is dropped by ExcelJS. It is read from the sheet's part, and written
  with a style that says nothing, so that it stays plain. The file is opened a second time only when it has a styled column or row.
- **The lock came along here:** the brief asks for the column that is not locked, so "not locked" and "formula hidden" are read into
  the app's own key now, for cells as well. The sheet's own lock is task 64's.
- **Before and after.** An invented workbook with none of them, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time.

**Tests.** Eight in `sheetLayout.test.ts` and one in `univerKeeps.test.ts`. Seven failed on the code before; two hold that a sheet
without a styled column gets no mark and that nothing past the shown size is read.

**The running app.** One walk takes tasks 60 to 64, after the last, with the captures; what it found is in the outcome of
[task 64](64-sheets-keeps-a-sheets-lock-and-its-open-cells.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 60 to 64, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
