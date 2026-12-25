---
summary: What Sheets keeps through a save, and where (split from sheets-app.md on 2026-12-25). The cell forms Univer's snapshot has and both writers must read (shared formulas, documents, truth values, errors), how an array formula keeps its range and values, how a single result is repeated over a fixed range, cells with a link, colours, the prefix Excel stores its newer functions with, the layout (widths, heights, merges, frozen panes, hidden parts, groups), and what sits in Univer's `custom` fields. Read before changing the xlsx or CSV reader, the writer or `snapshot()`.
updated: 2026-12-25
---

# What a save keeps in Sheets

The engine, the workers and the sizes are in [sheets-app.md](sheets-app.md). The code wins where this page and it
disagree.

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

**A cell with a link** (2026-12-25, `engine/links.ts`). ExcelJS makes such a cell
one of a kind of its own, drops its formula, and reads the address only. So
`inspectXlsx` takes the links out of each sheet before ExcelJS reads the file,
and hands out the element and the sheet's relationships as they are.

- A link sits in its cell's `custom` field as `link`: `address`, `place` (a cell
  of the workbook, or the part of a page) and `tip`. It stays when a person types
  new words, moves with its row, and goes when the cell is cleared. A link over a
  range goes on each cell of it that the file has.
- They are written after ExcelJS has made the file: the package is opened once
  more, `hyperlinks` goes in its place in the sheet's XML (the format has a fixed
  order, and Excel refuses a file with another one), and the relationships get one
  entry for each address. A workbook without links isn't opened again.
- A cell without a value gets none, as nobody sees a link in Sheets. A sheet gets
  65,530 at most, which is Excel's limit.
- An address is read out of the XML's escapes and put back into them, once each.
  One with a sign that no file can hold is left out.
- Nothing shows a link. The warning on opening names them only when a save would
  lose one, and that isn't known from the XML: `attachLinks` says whether every
  link is kept. One is lost when no cell of its range has a value, when its
  address or place can't be written, when a later link takes one of its cells,
  and when the sheet has more than Excel's limit.

**An array formula** (2026-12-25, `engine/arrays.ts`) is one formula that fills
several cells. Univer keeps those values beside the workbook and not in it, so
they aren't in the snapshot, and a number that stands in one of the cells blocks
the array (`#SPILL!`).

- On opening, the values of the other cells are taken out of the workbook and
  handed to Univer by `formula.mutation.set-array-formula-data`, the command it
  uses for its own results. The formula worker gets them the same way: a sum over
  the array that calculates before the array does needs them there.
- That command runs after `createWorkbook`, through `executeCommand` and not at
  once. When a workbook is closed, Univer tells of the arrays that went with it a
  moment later, and would take the new ones along.
- On saving, the last such command says which cell has which value, so the
  `.xlsx` and a CSV get all of them.
- The first cell has the file's range in `ref`. Only its size counts, because a
  row added above moves the cell and not the text. Univer's range wins. The
  file's is used while the formula gives an error. One result is another case,
  see below.
- No range is written over a cell with something of its own in it, nor when the
  first cell says `#SPILL!`: Excel would fill the range, over what was typed.
- An array formula typed in Sheets that fills only its own cell is saved without
  a mark. Excel's mark for its newer, spilling arrays (`cm` on the cell) is lost,
  as ExcelJS drops it: they are saved as arrays over a fixed range.

**An array with one result** (2026-12-25, `engine/repeatedResults.ts`). Over a
fixed range, `{=SUM(A1:A3)}` over `C1:C3`, Excel repeats it in every cell. A
spilling array has as many cells as results. Univer knows only the second kind.

- `engine/xlsxScan.ts` finds the cells with `cm`, and such an array has `spills`
  in its first cell's `custom` field. Every other one counts as fixed.
- After a change the result is put into the other cells through the same command
  as above, so they never block the array, are no edit and no step to undo. Then
  a second calculation runs for the formulas that read them, when the result is
  a new one. A save waits for it.
- An array is known by its `ref` and its formula without the references: a row
  added above changes those, and a formula typed over it changes the rest. That
  one is saved as an array of one cell.
- A cell of the range with something of its own takes the repeated results out,
  and the array is one cell's until it goes.
- One row or column of results over a larger range isn't repeated, as Excel
  would do.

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
| a cell | `spills` | its array has as many cells as results, see above |
| a cell | `link` | the address, the place and the tip of its link |

A cell's `ref` is Univer's own field, see the array formula above.

- A default height counts only with `customHeight` in the file. Nearly every
  Excel file names 15 or 14.4, which nobody chose. ExcelJS drops that attribute,
  so `engine/xlsxScan.ts` reads it from the sheet's own part. It writes it for
  every height but 15, which is saved as 15.001.
- The snapshot can't tell that a sheet was shown and hidden again, so
  `engine/univer.ts` notes it and drops `veryHidden` from the snapshot.
- ExcelJS marks a row as collapsed when its level reaches `outlineLevelRow`. The
  save writes that one above the highest level used, 7 at most.

Not kept: "hide all unused rows" (`zeroHeight`), which ExcelJS can't write. The
warning on opening names it as "hidden unused rows", after the filters. A sheet
that says "0" or "false" isn't named, as some programs write that on every sheet.
Nor is the `collapsed` mark beside a closed group kept; its rows stay hidden.
