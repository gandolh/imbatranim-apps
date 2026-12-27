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
