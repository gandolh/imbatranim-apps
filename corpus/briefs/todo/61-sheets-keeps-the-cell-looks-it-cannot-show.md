# Task 61: Sheets keeps the cell looks it cannot show

**Depends on:** 60, only so that one builder at a time works on what a save writes.

**Builder:** Opus: it decides, for each look, when a person's own change in Sheets wins over what the file said.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Excel can format a cell in ways that Sheets has no word for. Such a cell opens without them, and the next save takes
them out of the file: a hatched or graded fill, an indent, text centred across several cells, text that shrinks to
fit, a diagonal line, and the difference between two kinds of dashed line.

All in `apps/sheets/src/engine/xlsxMapping.ts`: `cellToUniverStyle` takes a solid fill only (lines 122-126) and three
of the horizontal and vertical places (128-134), and `BORDER_TO_UNIVER` (55-69) folds thirteen kinds of line into
seven. Shown by a script on 2026-12-27 with a file from openpyxl: all 14 such cells lost their look, and all kept it
when ExcelJS alone opened and saved the file.

A mark in the cell's `custom` field isn't the right place. Univer empties that field when somebody clears the cell
with Delete, and in Excel a cell's format stays then. A key of the app's own **inside the cell's style** stays through
typing, clearing, bold and a new fill, and goes with "clear format". Both were tried on 2026-12-27 on Univer's preset
for Node.

## Decisions

All settled. None is open.

- **What Univer has no word for sits in the cell's style under one key of the app's own, `own`.** Univer's types don't
  have it, so one function reads it and one writes it, and a test holds that Univer still hands it back after typing,
  clearing, a new fill, a row added above, and undo.
- **Kept there:** a pattern fill with its two colours and a gradient with its stops; indent, shrink to fit, reading
  order; the horizontal places "fill", "centre across", "justify" and "distributed" and the vertical "justify" and
  "distributed"; the two accounting underlines; the kinds of line that are folded; a diagonal line.
- **Colours in it are RGB,** through the palette, because the saved workbook has another theme.
- **What a person sets in Sheets wins.** The kept fill is written only while the cell has no fill in Univer. The kept
  place is written only while Univer has none, and the indent only while the place is the one it was read with. A kept
  underline counts only while the cell is underlined, and a kind of line only while that edge has the line and the
  colour it was read with.
- **A cell that has nothing but such a look is read too,** as an empty cell with a fill is today, and counts for the
  sheet's size.
- **Of a merged cell's other cells only the lines are read,** as today.
- **The window looks as today.** It shows no pattern and no indent. Showing them would be a change of its own.
- **A save never writes less than today.**

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `apps/sheets/src/engine/xlsxMapping.test.ts`, and a new module with its
  test for the key and its rules
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/links.ts`, `apps/sheets/src/engine/csv.ts`

## What to do

1. Make a file with openpyxl that has each of them in a cell of its own, an empty cell that belongs to a centring
   across three, and a theme colour in a pattern.
2. Write the test on Univer's preset for Node first: the key survives the five edits above.
3. Read the looks, then write them with the rule for each.

## Acceptance

- openpyxl reads the same looks in every cell before and after a save, straight and through Univer. The theme colour
  is there as RGB.
- In the running app: a hatched cell that gets a red fill is saved solid red, one that is cleared with Delete and
  typed into again keeps its hatching, and an indented cell that is centred loses its indent.
- A capture of the opened file is the same before and after the change.
- An invented workbook with none of them, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.
