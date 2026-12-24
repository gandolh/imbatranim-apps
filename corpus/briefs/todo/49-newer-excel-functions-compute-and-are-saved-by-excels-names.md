# Task 49: Newer Excel functions compute, and are saved by Excel's names

**Depends on:** none.

**Builder:** Sonnet: one table of names used on the way in and on the way out, with tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A formula with one of Excel's newer functions, such as `XLOOKUP`, `IFS`, `CONCAT` or `STDEV.S`, breaks in Sheets. It
shows its saved result until a cell it depends on changes, then `#NAME?`, and the save writes `#NAME?` into the file.
The other way round, `XLOOKUP` typed in Sheets is saved by a name that Excel doesn't look for. No warning names
either.

Excel writes these functions into the file with a prefix that it never shows: `_xlfn.XLOOKUP`, and `_xlfn._xlws.` for
`FILTER` and `SORT`. `apps/sheets/src/engine/xlsxMapping.ts:180` takes the formula as it stands, and Univer has no
function of that name. Line 359 writes a formula as it was typed, without the prefix.

This came up while the todo's question about array formulas was looked into, since most of today's array functions
have the prefix. Shown by a script on 2026-12-24 with Univer's own engine: with `_xlfn.` in front, `XLOOKUP`,
`STDEV.S` and `SORT` give `#NAME?` after an edit. Without it they give 2, 1 and a sorted list. What Excel shows for a
name without its prefix was not tried, as no Excel is at hand. XlsxWriter's documentation says `#NAME?`.

## Decisions

All settled. None is open.

- **One table of names, used both ways.** Reading takes the prefix off a name in the table, and writing puts it on. So
  a formula goes back into the file as Excel wrote it.
- **The names are Univer's own list of 141,** `NEW_EXCEL_FUNCTIONS`, plus `CONCAT` and `AGGREGATE`, which XlsxWriter's
  list has and Univer computes. The list is copied: the xlsx worker doesn't load Univer's engine, and shouldn't for a
  list. A test compares the copy with the original, so an update of Univer shows.
- **`FILTER` and `SORT` get `_xlfn._xlws.`,** the others `_xlfn.`.
- **Univer's own function for this isn't used.** `getNewFormulaWithPrefix` gives `SORT` the short prefix,
  `_xlfn.SORT`, and doesn't know `CONCAT` (shown by the same scripts). It also needs the engine in the window, while
  the file is read and written in the worker.
- **Only a function's name is changed:** a whole word before an opening bracket, outside quoted text and outside
  quoted sheet names.
- **What isn't in the table stays as it is, both ways:** `_xlfn.ANCHORARRAY`, `_xlfn.SINGLE`, and every formula with
  `_xlpm.` in it (`LET` and `LAMBDA`). They are kept in the file as today and still don't compute.
- **The formula bar then shows `=XLOOKUP(`, as Excel does.** No word of the app changes.
- **A save never writes less than today.** A file whose formulas have no such function is written as now.

## Files you OWN

- A new module and its test for the names in `apps/sheets/src/engine/`
- `apps/sheets/src/engine/xlsxMapping.ts` (lines 180 and 359), `apps/sheets/src/engine/xlsxMapping.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/csv.ts`: a CSV has no formulas of Excel's
- `apps/sheets/src/engine/sharedFormulas.ts`, `apps/sheets/src/engine/xlsxScan.ts`

## What to do

1. Reproduce both losses first: a file with `_xlfn.XLOOKUP`, `_xlfn.STDEV.S`, `_xlfn._xlws.FILTER` and saved results,
   and `=XLOOKUP(` in a snapshot that is saved.
2. Write the table and the two functions, then use them at the two lines.
3. Walk it once in a browser: open the file, change a cell the formulas depend on, save, and look at the formulas in
   the file.
4. Add a short paragraph to `corpus/wiki/sheets-app.md`.

## Acceptance

- After the edit in the walk, the three cells show new results and none shows `#NAME?`.
- Read with openpyxl, the saved file has `_xlfn.XLOOKUP`, `_xlfn.STDEV.S` and `_xlfn._xlws.FILTER`, and an `=XLOOKUP(`
  typed in Sheets has the prefix too.
- `="XLOOKUP(1)"`, a sheet named `SORT(1)` in a reference, and `_xlfn.ANCHORARRAY(E1)` come out as they went in.
- On a copy of an invented workbook without such functions, a save from before the change and one from after it have
  the same sheets, byte for byte.
- `npm run check` exits 0.
