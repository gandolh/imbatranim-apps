---
summary: What Sheets keeps through a save, and where (split from sheets-app.md on 2026-12-25). The cell forms Univer's snapshot has and both writers must read (shared formulas, documents, truth values, errors), how an array formula keeps its range and values, how a single result is repeated over a fixed range, cells with a link, colours, turned and raised text, the looks that Univer has no word for, the prefix Excel stores its newer functions with, the names of sheets, what a workbook says about itself, and what the warning on opening names because no save keeps it. How a sheet is set up for paper and its printed cells are in sheets-paper.md. The layout and the table of Univer's `custom` fields are in sheets-layout.md. Read before changing the xlsx or CSV reader, the writer or `snapshot()`.
updated: 2026-12-30
---

# What a save keeps in Sheets

The engine, the workers and the sizes are in [sheets-app.md](sheets-app.md), the layout and the table of `custom` fields
in [sheets-layout.md](sheets-layout.md), and what is kept for paper and of a lock in [sheets-paper.md](sheets-paper.md). The code wins where this page and it disagree.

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

**Turned, raised, lowered and double underlined text** (2026-12-27) is in Univer's own `tr`, `va` and `ul.t`, for a cell and
for a run in it. An angle changes its sign on the way: Excel counts upwards and Univer downwards, so its button "up" sets
-45. Text upright letter by letter is `v: 1` with no angle.

**Turned text that also wraps opens level** (2026-12-30), wrapped inside its cell, and the file's angle is kept as `turn` in `own`,
below. Univer lays the wrapped lines out as wide as the cell and turns the whole block, so in a low row the text ran over empty
neighbours and was cut at a filled one. The style of a whole row or column goes by the same rule.

- Any `tr` on such a cell is a person's own choice, an angle of 0 too, and then the kept turn isn't written. With the wrap turned
  off the turn stays, and the cell opens turned the next time.
- Upright text stays as Univer draws it, the whole word on its side, with a wrap and without one: its letters a few to a line read
  worse. An angle without a wrap is drawn well and stays too.
- A cell that a person turns and wraps in the window is drawn turned until the file is opened again.

**"No underline"** can stand in a file as `<u val="none"/>` (2026-12-29). ExcelJS hands over the word "none", and Sheets reads
it as no underline, for a cell and for a run in it. The save writes no `<u>` there, which means the same.

**What Univer has no word for** (2026-12-27, `engine/cellLook.ts`) sits inside the cell's style under the app's own key `own`: a
patterned or graded fill, the places "fill", "centre across", "justify" and "distributed", an indent, shrinking, the turn of
wrapped text, the reading order, the two accounting underlines, the kinds of line that Univer folds into others, a diagonal
line, "not locked" and "formula hidden". The window shows none.

- **In the style and not in `custom`,** because Univer empties `custom` when somebody clears the cell, and in Excel the format
  stays then. "Clear format" takes it along.
- **What a person sets in Sheets wins.** The kept fill is written while the cell has no other, the kept place while Univer has
  none, an indent while the place is the one it was read with, a turn while Univer has no angle, an underline while the cell has as many lines under it, a kind
  of line while the edge has the colour and the kind it was read with.
- **Univer copies only the keys it knows** when it writes a style into a cell: a deleted row that undo brings back, a pasted cell,
  an added row. `carryLooks` puts `own` back after `sheet.mutation.set-range-values`. Undo names the whole style of a cell, so
  there a style without `own` takes it away.
- ExcelJS reads the reading order "0" (it follows the text) as one from the left. Google's files say "0" of every cell.

## The names of newer functions

Excel stores a newer function with a prefix that it never shows, `_xlfn.XLOOKUP`, and `_xlfn._xlws.` for `FILTER` and
`SORT`. Univer knows the plain names only: a stored one shows its saved result until something it depends on changes, then
`#NAME?`. `engine/functionNames.ts` takes the prefix off on opening and puts it on for a save (2026-12-24). Its list is a
copy of Univer's `NEW_EXCEL_FUNCTIONS` with `CONCAT` and `AGGREGATE` added, because the xlsx worker doesn't load Univer; a
test compares the two. Any other prefixed name, and a whole formula with `_xlpm.` in it (`LET`, `LAMBDA`), is kept as it is
and doesn't compute.

## The names of sheets

Excel takes a name of 1 to 31 signs, without `: \ / ? * [ ]`, without an apostrophe at either end, not "History" in any
case, and not one that another sheet has in other capitals. ExcelJS throws at such a name, on opening and on saving.
`engine/sheetNames.ts` gives each sheet a name that Excel takes (2026-12-27): forbidden signs become `_`, a longer name is
cut, and a taken or reserved one gets " 2", " 3" and so on inside the 31. A name that Excel takes never changes, also when
an earlier sheet's name is cut to it.

- **On opening** the new names go into the workbook's part before anything reads it, so ExcelJS and the maps by sheet name
  (links, own row heights, spilling arrays) see the same one. The tab shows it.
- **On saving** they are given once more, for a name typed in Sheets, which takes "History", and for a copied sheet, which
  Univer calls "(Copy)" with no look at the length. The tab keeps the name as it was typed until the file is opened again.
- **Formulas and links follow**, in quotes. Text in quotes, a table's column and a sheet of another workbook
  (`[1]History!A1`) stay as they are, and so does a link's place when it has an address: that is a place in another file. An
  address that begins with `#` is one in this workbook.

## What a workbook says about itself

Its author, title, subject, keywords, comment, category, status, language, company, manager and the time it was made sit in
the workbook's own `custom` field as `about` (2026-12-27), by ExcelJS's names for them. "Last changed by" is "Unknown" and
the time of the change is the save's, because Sheets doesn't know who saves. A workbook without an author gets "Unknown". A
time that can't be read is left out.

## What is named and not kept

The bar over the grid and the notification on opening name what a save loses. The list, its order and the sentence are in
`engine/xlsxScan.ts`. The sentence ends "lose them", and "lose it" only for conditional formatting or data validation
alone, whose words are singular (2026-12-27).

- **Sparklines** (2026-12-27), the small charts inside a cell, are named after the charts. They stand in the extension
  list of the sheet's own XML, where neither ExcelJS nor Univer has a place for them. A sparkline holds the addresses of
  the cells it draws and of its own cell, and a wrong one after a moved row would show other numbers without a sign, so
  they aren't carried like the elements in [sheets-paper.md](sheets-paper.md).
- The search looks for the single `sparkline` element with any prefix. `sparklineGroup` and `sparklines` also stand in a
  group that is empty.
