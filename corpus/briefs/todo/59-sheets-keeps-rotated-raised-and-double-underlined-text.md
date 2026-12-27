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
