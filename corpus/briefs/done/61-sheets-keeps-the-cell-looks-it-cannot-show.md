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

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 61). The new `apps/sheets/src/engine/cellLook.ts` reads what Univer has no
word for into the key `own` of the cell's style, and writes it back where Univer's own fields have left room for it.

- **openpyxl reads the same look in every cell** before and after a save, straight and through Univer, from a file it wrote: 26
  cells with a hatched, a grey and two graded fills, indents, "fill", "justify", "distributed", centring across three with two empty
  cells in it, shrinking, both reading orders, both accounting underlines, diagonal lines, the six folded kinds of line, and a
  merged cell with a line on its last cell. The code before lost all of them.
- **Theme colours are RGB** after the save: accent 1 with a tint of 0.4 is 95B3D7, as in Office's palette. These two cells are the
  only ones that openpyxl reads otherwise.
- **The rules for a person's own choice** are in the tests: a fill, a place, an underline, and an edge's colour or kind each win over
  the file's. A double accounting underline also goes when the cell gets a single one.
- **Univer keeps the key** through typing, clearing, a new fill, another place, a row added above and undo. "Clear format" takes it.
- **Univer drops it from a cell that it writes anew,** which the brief didn't know: a deleted row brought back by undo, a pasted
  cell and an added row had the known parts of the style only. For a locked form that would have closed the open cells of such a
  row (task 64). `carryLooks` puts the key back after that one command, from what the command carries. `engine/univer.ts` calls it, and
  only for a workbook that has the key somewhere.
- **A reading order of "0"** means that it follows the text. ExcelJS takes it for one from the left, and Google's files say it of
  every cell. When the file has a "0" anywhere, "from the left" isn't kept for its cells; "from the right" always is.
- **Not kept:** a graded fill with a colour that can't be read, and an accounting underline of a part of a cell's text.
- **Before and after.** An invented workbook with none of them, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time.

**Tests.** 29 in the new `cellLook.test.ts` and two in `univerKeeps.test.ts`. 28 of the 30 written first failed on the code before; the
one for a deleted row and a pasted cell came with `carryLooks`.

**The running app.** One walk takes tasks 60 to 64, after the last, with the captures; what it found is in the outcome of
[task 64](64-sheets-keeps-a-sheets-lock-and-its-open-cells.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 60 to 64, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
