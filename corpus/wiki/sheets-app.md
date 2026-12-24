---
summary: How the Sheets app is built, moved in from the OS on 2026-10-22. Univer 0.25.1 with the ExcelJS bridge, the shared refcounted xlsx worker, Univer's formula engine in a worker of each window's own (2026-10-28), why each sheet is sized to its data and its formulas' references (the row-1000 bug), the main-thread task the owner accepted, the big first calculation (a save waits for it since 2026-11-05; the freezes stay, no Univer setting spaces the results), the formula bar's progress words, and the cell forms Univer saves that the two writers must read (shared formulas, documents, truth values, since 2026-12-23), the prefix Excel stores its newer functions with, and the layout it keeps (widths, heights, merges, frozen panes, hidden parts, groups) and what it puts in Univer's `custom` fields.
updated: 2026-12-25
---

# Sheets

`apps/sheets/` was copied from the OS's built-in at imbatranimOS `56e23b7` and
replaced it on 2026-10-28 ([status.md](status.md)). The code wins where this
page and it disagree. Test workbooks: [test-files.md](test-files.md).

## Engine

`@univerjs/presets` 0.25.1, ExcelJS 4.4.0 and fflate, exact pins, as the
built-in had them. Univer's stylesheet needs two declared allowances, its
`--univer-` namespace and one dropped scrollbar reset
([stylesheets.md](stylesheets.md)).

## The xlsx worker

`engine/xlsxWorker.ts` parses and saves, one file in `dist/os/workers/`
shared by every Sheets window. `engine/xlsxBridge.ts` counts its holders and
stops it only when no window holds it and nothing is in flight, so closing a
window during a save no longer loses the write.

## Formulas in a worker

Since 2026-10-28 Univer's formula engine runs in `engine/formulaWorker.ts`, one
per window (`workers/formulaWorker-*.mjs` in the build). The 6.8 s main-thread
freeze on a 220,000-formula workbook is gone, and a save waits for results.
One task of 210–285 ms stays after the grid draws: Univer's `WHEN_EMPTY` scan
in `TriggerCalculationController._initialExecuteFormula`. The owner accepted
it on 2026-10-28; `CalculationMode.FORCED` and an upstream report were not
tried.

## What a saved cell looks like

`f` and `v` are not the whole cell. Univer's snapshot has more forms, and
both writers read them (2026-12-23):

- **A shared formula.** A fill or a paste stores the formula once, with an id
  in `si`; the other cells have the `si` and no `f`. `engine/sharedFormulas.ts`
  gives each cell its own `f` before `snapshot()` hands the workbook out. An
  `si` without its first cell throws `LostFormulaError`, which names the cell,
  and nothing is written. Univer moves the `f` on when the first cell is
  overwritten or deleted, so this should be rare.
- **A document**, `p`, for text with a line break or with mixed styles; `v` is
  null. Lines are paragraphs (`\r`), styles are runs. The `.xlsx` gets rich
  text, and wrapped text when there is more than one line; a CSV gets the plain
  text. Opening makes the same form: Univer's editor drops a line break that
  sits in `v`. A run is drawn without the cell's style, so it carries all of it.
- **A truth value**, `v: 1` or `0` with `t: 3`.
- **An error that no formula made** is its word in `v`, with `error: true` in the
  cell's `custom` field (2026-12-24). Univer's engine takes the word for an
  error by itself; the mark is for the save, which writes an error only for a
  marked cell with one of Excel's seven words. `custom` is the app's own field:
  Univer keeps it when a person types in the cell or adds a row above, and drops
  it when the cell is cleared.

A CSV has a date or a time as shown (`numfmt`, the version Univer uses) and
every other number with all its digits. `+5`, `1.50` and `1e5` open as numbers,
so that a sum counts them, and keep their own characters in the cell's `custom`
field as `written` (2026-12-25). The save writes those while the cell still holds
the same number and no formula. Rows whose text wraps are fitted when
their sheet is first shown, because a file from another program may have no
heights. A row with a height in the file keeps it.

The reader goes over the cells that the file has, so an empty one with a style is
kept and counts for the sheet's size. Of a merged cell's other cells it takes the
border only: Excel keeps the merge's right and bottom border there, and Univer
draws it from there.

**A cell with a link** (2026-12-25). ExcelJS makes such a cell one of a kind of
its own and drops its formula. `inspectXlsx` takes the links out of each sheet
before ExcelJS reads the file, after the scan for the warning, so the cell opens
as any other. The address is still lost.

Still lost on opening, found 2026-12-23: the spilled cells of an array formula,
which Univer doesn't put in its snapshot.

**Colours** (2026-12-24). `engine/palette.ts` finds a colour of the theme by its
number and tint in the file's own `theme1.xml`, and a numbered one in the file's
`indexedColors` or the format's list. The save writes RGB, so a workbook whose
theme is changed later in Excel keeps the old colours in these cells. A font in
the theme's first dark colour says nothing when that is black: every ordinary
cell has it, and each would carry a style.

## The names of newer functions

Excel stores a newer function with a prefix that it never shows, `_xlfn.XLOOKUP`, and `_xlfn._xlws.` for `FILTER` and
`SORT`. Univer knows the plain names only: a stored one shows its saved result until something it depends on changes, then
`#NAME?`. `engine/functionNames.ts` takes the prefix off on opening and puts it on for a save (2026-12-24). Its list is a
copy of Univer's `NEW_EXCEL_FUNCTIONS` with `CONCAT` and `AGGREGATE` added, because the xlsx worker doesn't load Univer; a
test compares the two. Any other prefixed name, and a whole formula with `_xlpm.` in it (`LET`, `LAMBDA`), is kept as it is
and doesn't compute.

## The layout

`engine/sheetLayout.ts` reads and writes widths, heights, hidden rows and
columns, merges and frozen panes; `xlsxMapping.ts` hides the sheets
(2026-12-23). Things that aren't plain from the types:

- 7 px a character unit, 96 px to 72 pt. Widths become whole pixels; heights
  don't, so 40 pt is 40 pt again after a save.
- Univer marks a row whose height was set with `ia: 0`; only those are written.
  A set height equal to its default has no `h`, and `ah` is Univer's own fit.
- A sheet's default column width (Google Sheets writes one) becomes the width
  of each shown column, because the snapshot has no word for it.
- ExcelJS leaves out a column of exactly 9 characters and a hidden row with no
  cells; the first gets 9.001, the second a height.
- `freeze.startRow` is the first row that scrolls. When a person froze the
  panes after scrolling it is more than `ySplit`, and the rows above would be
  out of reach, so the file freezes them all.
- Undoing a width runs no `sheet.command.`. An undo counts as an edit when one
  of its mutations ran, so Ctrl+Z with nothing to undo leaves Save off.

**What Univer has no word for** sits in the `custom` field it leaves to the app
(2026-12-25). A row's or column's moves with it when another is added above.

| On | Field | Says |
|---|---|---|
| a row, a column | `outlineLevel` | its level in a group, 1 to 7 |
| a sheet | `ownRowHeight` | `defaultRowHeight` is the file's own |
| a sheet | `veryHidden` | hidden by a macro's author, not in Excel's list |
| a sheet | `summaryBelow`, `summaryRight` | `false` when a group's summary is on the other side |
| a cell | `error` | its word is an error, see above |
| a cell of a CSV | `written` | the number's own characters in the file |

- A default height counts only with `customHeight` in the file. Nearly every
  Excel file names 15 or 14.4, which nobody chose. ExcelJS drops that attribute,
  so `engine/xlsxScan.ts` reads it from the sheet's own part. It writes it for
  every height but 15, which is saved as 15.001.
- The snapshot can't tell that a sheet was shown and hidden again, so
  `engine/univer.ts` notes it and drops `veryHidden` from the snapshot.
- ExcelJS marks a row as collapsed when its level reaches `outlineLevelRow`. The
  save writes that one above the highest level used, 7 at most.

Not kept: "hide all unused rows" (`zeroHeight`), which ExcelJS can't write, and
the `collapsed` mark beside a closed group; its rows stay hidden.

## Sheet size: the row-1000 bug

A Univer sheet is 1,000 × 20 cells unless told otherwise, and a single-cell
reference outside it isn't a reference: `=A1001*2` computes `#NAME?`, and a
save writes that as the cached value. Ranges are unaffected
(`SUM(A1:A5000)` computes past the edge). On the 220,000-formula test
workbook about 95% of formulas were errors.

Since 2026-10-28 `engine/extent.ts` sizes each sheet: `parse` notes every cell
with data, every merge and every cell a formula anywhere in the workbook points
at by a single-cell reference (own sheet or named, quoted names too), and sets
`rowCount` and `columnCount` from the furthest, never under 1,000 × 20 and
never past Excel's 1,048,576 × 16,384. Not Excel's whole grid, because Univer
lays out every row and column. `csvToUniver` gets a row per line. String
literals are skipped, so `INDIRECT("A5000")` past the data still errs.

## The big first calculation

With every formula really computing, the 220,000-formula workbook's first
calculation takes 4.6–5.3 minutes in the worker (load 20–40), and the main
thread freezes 1–4 s in bursts while results land (RPC deserialization,
writing values, GC, a redraw). The owner chose on 2026-11-03 to let the
freezes stay; a sheet with one reference at Excel's last row draws its grid in
1.6–2.1 s, scrolling it untried.

**A save waits for the first calculation** (2026-11-05). Univer's
`onCalculationResultApplied` waits for the *latest* calculation and counts a
stopped one as finished. An edit during the first calculation stops it and
starts it again with the edit added (the trigger controller keeps the first
calculation's dirty data until a run ends without a stop), so a save resolved
in that gap and wrote formulas with no cached values. `engine/firstCalculation.ts`
tracks the first calculation itself, from the first `calculationStart` after a
load to the first `calculationEnd` that isn't `STOP_EXECUTION`; `snapshot()`
waits for it (15 minutes at most) and the toolbar says "Saving once the
formulas finish calculating…". Left open: an edit landing after a run's
SUCCESS but before its results are written can still let a save resolve early.

**The formula bar's progress words.** Univer's formula plugin asks for
`sheets-formula.progress.{analyzing,calculating,array-analysis,array-calculation,done}`
and no 0.25.1 locale has them; the en-US locale merges ours in. They show only
for a run over about a second (the controller's start timer). Univer's own bar
reads "Done" at a stop, before the restart.

**No setting spaces out the results** (a look on 2026-11-05). In 0.25.1 the
engine's `intervalCount` (default 500) only sets how often the worker yields
and posts a six-number progress message; each run's results go to the main
thread as one `SetFormulaCalculationResultMutation` with the whole `unitData`,
applied in one go, and `@univerjs/rpc` has no chunking. The upstream report's
text is in brief 03's outcome.
