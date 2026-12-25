# Task 50: An array formula stays an array formula

**Depends on:** 49, so that arrays made with the newer functions compute, and 47, which changes the same reader.

**Builder:** Opus: the spilled values change hands between the file, the window and the formula worker, and a slip
writes wrong numbers.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A workbook with an array formula breaks in Sheets, and the save writes the broken state into the file. An array
formula is one formula that fills several cells. Change any cell it depends on, and its first cell shows `#SPILL!`,
and so does every sum over the array. No warning names it.

The todo asked to find out first. Found on 2026-12-24 by scripts with this repo's reader and writer and Univer's own
engine:

- **Opening.** ExcelJS gives the first cell as a formula with `shareType: "array"` and `ref: "C1:C3"`, and the other
  cells as plain numbers. `cellValueToUniver` in `apps/sheets/src/engine/xlsxMapping.ts:178-184` takes the formula and
  drops the other two facts.
- **After an edit.** Univer fills the array itself, finds the plain numbers in the way, and says `#SPILL!`.
- **Saving, even with no edit near it.** The first cell is written as an ordinary formula (line 359) and the others as
  fixed numbers. The array is gone from the file. An array formula in one cell, such as a sum of products, loses its
  mark in the same way.
- **An array made in Sheets,** `=SEQUENCE(3)`: only the first value is in the snapshot, so the file has one of three.

What Excel shows for these files was not tried, as no Excel is at hand.

## Decisions

All settled. None is open.

- **On opening, an array's other cells are handed to Univer as spilled values and not as typed ones.** The engine
  takes them out of the cells before `createWorkbook` and runs `formula.mutation.set-array-formula-data` with the
  ranges and the values, the command Univer uses for its own results. Shown by script: the values are on screen
  without a calculation, a changed cell recomputes the array, and a row inserted above moves the range.
- **The first cell keeps its saved result,** so opening a file starts no calculation it doesn't start today.
- **The range from the file stays on the first cell** in its `ref` field, which Univer has for this and keeps. It is
  needed for an array formula in one cell, which has no spilled range.
- **On saving, the engine puts the arrays into the snapshot,** beside `expandSharedFormulas` in
  `apps/sheets/src/engine/univer.ts:142-143`: the ranges and values of the last such command that `onCommandExecuted`
  saw. Both writers then find every value in its cell, so a CSV gets all three values of `=SEQUENCE(3)` too.
- **The writer marks the first cell** with `shareType: "array"` and its range. A spilled range from Univer wins over
  the one from the file.
- **The mark is written only when no other cell of the range holds a value of its own.** A number typed into the array
  blocks it, and the first cell says `#SPILL!`. Univer still names the whole range then (shown by script), and Excel
  would write the array's values over the typed number. Such a formula is saved as an ordinary one, as today.
- **A formula typed over the first cell of a one-cell array keeps the mark.** Sheets computes every formula as an
  array formula, so the mark changes no result.
- **`writeArrayFormulaToSnapshot`, Univer's own option, stays off.** It writes the spilled values into the live cells,
  where the next calculation finds them in the way.
- **An array formula typed in Sheets that fills only its own cell is saved without a mark,** as today. The wiki page
  says so.
- **A save never writes less than today.** When an array can't be computed for another reason, its formula and range
  are still written, with the result Sheets shows.
- **If the formula worker doesn't take the command in the running app, stop and write down what happens.** The scripts
  ran the engine in one thread, and the app runs it in a worker.

## Files you OWN

- A new module and its test for the arrays in `apps/sheets/src/engine/`
- `apps/sheets/src/engine/univer.ts`, `apps/sheets/src/engine/univer.test.ts`
- `apps/sheets/src/engine/xlsxMapping.ts` (the formula's branch in the reader and in the writer),
  `apps/sheets/src/engine/xlsxMapping.test.ts`, `apps/sheets/src/engine/extent.ts` (an array's range counts for the
  size)
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/firstCalculation.ts`, `apps/sheets/src/engine/sharedFormulas.ts`,
  `apps/sheets/src/engine/csv.ts`

## What to do

1. Reproduce it first, with a file from openpyxl (`ArrayFormula`) and one from ExcelJS that also has saved results: a
   three-cell array, a sum over it, a two-by-two array, and a one-cell sum of products.
2. Walk the seeding in a browser before anything else, with the formula worker running. This is the step that can
   fail.
3. Write the two pure functions, lifting the values out and putting them back, and test them on their own.
4. Wire them into the engine, then the writer.
5. Walk it: open, change a cell the array depends on, insert a row above, save, open again.
6. Move the array lines in `corpus/wiki/sheets-app.md` from what is lost to what is kept.

## Acceptance

- In the walk no cell shows `#SPILL!`, the array and its sum have the new values, and the saved file read with
  openpyxl has an `ArrayFormula` with the right range and the right values in every cell of it.
- Opened and saved with an edit far away, the file has the array, its range and its values as before.
- `=SEQUENCE(3)` typed in Sheets is in the .xlsx as an array over three cells with 1, 2 and 3, and in a CSV as three
  lines.
- The one-cell sum of products is still an array formula in the file.
- A number typed into one of the spilled cells gives `#SPILL!`, as in Excel. Saved like that, the file has the typed
  number and no array range over it. Taking the number out again brings the array back, in the window and in the next
  save.
- Every test that `apps/sheets/src/engine/univer.test.ts` and `apps/sheets/src/engine/sharedFormulas.test.ts` have
  today passes unchanged.
- On a copy of an invented workbook without arrays, a save from before the change and one from after it have the same
  sheets, byte for byte.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 50). The arrays are in `apps/sheets/src/engine/arrays.ts`:
`takeSpilledValues` on opening, `putArrays` on saving.

- **The formula worker takes the command.** Walked first, as step 2 asks. With the array untouched and another cell of
  `=SUM(C1:C3)+J1` changed, the sum is 141 with the values handed over and 11 without.
- **The command runs a moment after the workbook is made.** Found by script: Univer tells of the arrays of a closed
  workbook only after the call that closed it, and took the new ones along. A second file opened in the same window was
  walked and keeps its arrays.
- **The file's range is used only while the formula gives an error.** A formula with one result is saved as an array of
  one cell, whatever range the file had. Otherwise a `FILTER` that shrinks to one row, or a sum typed over the first
  cell, would stand in Excel once for each cell of the old range.
- No range is written over values of another array either: two ranges that overlap make a file Excel refuses.
- `corpus/wiki/sheets-app.md` went over the corpus's 200 lines. What a save keeps is now in
  [sheets-save.md](../../wiki/sheets-save.md), and the arrays are described there.

**Known gaps.** One result over several cells (`{=SUM(A1:A3)}` over `C1:C3`): Sheets shows it once as soon as it
calculates, and saves what it shows. Before, the other cells kept their old numbers. Excel's own mark for its newer,
spilling arrays is dropped by ExcelJS, so such an array is saved over a fixed range.

**Walked** in a browser with the worker, on a copy of the code: opened, A2 changed, a row added above, saved, opened again,
saved after an edit far away; a number typed into the array, saved, taken out, saved; `=SEQUENCE(3)` in an .xlsx and in a
CSV; a file from openpyxl without saved results. The files were read with openpyxl: ranges and values are right in each.
**No Excel was at hand.**

**Before and after.** An invented workbook without arrays, saved by the code before and after, straight and through
Univer: 63 facts read by openpyxl, none different, and every part byte for byte the same but `docProps/core.xml`, which
has the time.

**Tests.** 39 new ones; those from before are unchanged. Four of them run Univer's own engine and read the saved XML. 26
failed first against a stub. 26 rules were taken out or loosened one at a time: 24 were caught at once, and the other two
(an array too long for its sheet, a filled formula's range) got a test each, which then caught them.

**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for this run's tasks, at
its end; the last one's outcome has the result.
**Checks skipped:** Excel; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
