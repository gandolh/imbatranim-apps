# Task 59: Sheets keeps rotated, raised, lowered and double underlined text

**Depends on:** 58, only so that one builder at a time works on what a save writes.

**Builder:** Sonnet: three facts, each with a field Univer has.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Text that is rotated, raised (as in x²), lowered or underlined twice opens in Sheets as plain text, and a save writes
it as plain text. Text that a person rotates in Sheets itself, with the button in its toolbar, is upright again after
a save.

`fontToStyle` and `cellToUniverStyle` in `apps/sheets/src/engine/xlsxMapping.ts:96-143` read none of the three, and
`styleToFont` and `applyUniverStyle` (lines 294-350) write none. ExcelJS reads and writes them (`textRotation`,
`vertAlign`, `underline` as "double"). Univer has a field for each: `tr`, `va` and `ul.t`. Shown by a script on
2026-12-27 with a file from openpyxl. That Univer hands the three fields back after typing, clearing and other formats
was tried in the same way. The lost rotation from the toolbar was read in the code.

## Decisions

All settled. None is open.

- **Each goes into Univer's own field,** so the window shows the text as the file has it, in the way it has shown the
  file's colours since brief 43. No word, button or message changes.
- **An angle changes its sign on the way:** Excel counts upwards and Univer downwards (its button "up" sets -45). Text
  standing upright letter by letter is `v: 1`.
- **Raised and lowered text counts for a cell and for a run inside it,** because both go through `fontToStyle`.
- **An underline of the kind "accounting" opens as today,** single or double. The kind itself is kept by brief 61.
- **Rotated text gets no new row height.** A row with a height in the file has it already, and one without is fitted
  by Univer as today.
- **A save never writes less than today.**

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `apps/sheets/src/engine/xlsxMapping.test.ts`
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/cellText.ts`

## What to do

1. Make a file with openpyxl: angles of 45, 90, -45 and -90, text standing upright, raised and lowered cells, "x²" as
   rich text with a raised run, and a double underline.
2. Read them, then write them.
3. In the running app, rotate a cell with the toolbar, save, and read the file.

## Acceptance

- openpyxl reads the same angles, raised and lowered text and underlines before and after a save, straight and through
  Univer, the run in the rich text included.
- The cell rotated in the running app has its angle in the saved file.
- One capture in a browser: each angle leans the way openpyxl's number says, and "x²" is raised.
- "does not invent a style on a plain cell" passes unchanged.
- An invented workbook with none of them, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 59). `fontToStyle`, `cellToUniverStyle`, `styleToFont` and
`applyUniverStyle` in `apps/sheets/src/engine/xlsxMapping.ts` read and write Univer's `tr`, `va` and `ul.t`.

- **openpyxl reads the same** before and after a save, straight and through Univer, from a file it wrote: angles of 45, 90, -45,
  -90 and 30, text standing upright, a raised and a lowered cell, "x²" with a raised run, a double and a single underline.
- **A double accounting underline** opens and is saved as a double one. The kind is brief 61's.
- **Before and after.** An invented workbook with none of them, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time. So is one without groups, saved by
  the code from before task 55 and by this one.

**Tests.** Eleven in `xlsxMapping.test.ts` and one in `univerKeeps.test.ts`. Ten failed on the code before; two hold that text turned
back or put back on the line is saved as such. "does not invent a style on a plain cell" passes unchanged.

**The rules of tasks 55 to 59, broken on purpose:** 20, one at a time, and each was caught by a test.

**The walk of tasks 55 to 59,** in a browser with the workers, on a copy of the code. The saved files were read with openpyxl.

- **Task 55:** a sheet renamed to "History", then a copy of a sheet with a name of 31 characters. Both saves were made, and both
  files opened again with "History 2" and "Kilos picked in the north orc 2" on the tabs and the formulas' values as before.
- **Task 58:** a tab coloured and the gridlines hidden from Univer's menus. Save was on after each, and both are in the file. In
  light and dark, the tabs have the file's colours and the sheet without gridlines has none.
- **Task 59:** a cell turned with the toolbar's "Tilt Up" has the angle 45 in the file. In light and dark, each angle leans the way
  openpyxl's number says, and "x²" is raised.

**How Univer draws it,** left as it is:

- Text standing upright is drawn as a whole word turned by 90 degrees, not letter by letter. The file keeps it as it was.
- Turned text that also wraps is spread over its neighbours and cut at the cell's left edge. It stood upright before this task.
- A tab with a colour that is the open one shows it as a line under its name, on white in the dark theme too.

**Checks run:** the full `npm run check`, once for tasks 55 to 59, after the last change of the code: exit 0, 1459 tests passed and 3
skipped, none of them of these tasks.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
