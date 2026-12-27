---
summary: What Sheets keeps for paper through a save (split from sheets-save.md on 2026-12-27) - the elements that are carried as they stand and how one gets into a written part in the format's order, "fit to page", print areas, repeated rows and columns, page breaks, and how a range moves with its rows by marks on its ends. Read before writing another element into a saved .xlsx or keeping another address.
updated: 2026-12-27
---

# What a save keeps for paper in Sheets

What a save keeps of a cell is in [sheets-save.md](sheets-save.md), the layout and the table of `custom` fields in
[sheets-layout.md](sheets-layout.md). The window shows none of what is on this page. The code wins where they disagree.

## How a sheet is set up for paper

`printOptions`, `pageMargins`, `pageSetup` and `headerFooter` are carried as they stand in the file (2026-12-27): `inspectXlsx`
reads them from the sheet's part, and they sit in the sheet's `custom` field as `paper`, text by element name. Nothing in them
is an address, so no row moves them.

- **`engine/sheetElements.ts` puts an element into a written sheet:** in the place of the library's own, or in its place in the
  format's fixed order, which Excel insists on. Links go through it too. The written file is opened once more for all of them,
  and not at all when there are none.
- **"Fit to page"** is an attribute of the sheet's properties and is set through ExcelJS, from `fitToPage` in the `custom` field.
  ExcelJS writes it before the side of the summaries and Excel wants it after, so the two are put in order.
- An attribute with a prefix goes, `r:id` first of all: the printer's own settings are a part that the saved file doesn't have.
- The margins and the page setup that ExcelJS writes for every sheet aren't kept, so an ordinary workbook carries nothing.
- An element of somebody's saved view (`customSheetViews`) has the same name and isn't the sheet's.
- A picture in a header goes, and the bar names it as an image.

## The cells that are printed, and where a page ends

A print area and the rows and columns repeated on each page are names in the workbook's part (`_xlnm.Print_Area`,
`_xlnm.Print_Titles`), and the breaks stand in the sheet's `rowBreaks` and `colBreaks`. `inspectXlsx` hands them out as text,
and `engine/printedCells.ts` reads and writes them (2026-12-27). ExcelJS writes an area of two parts as two names, which Excel
takes for damage, and it knows no break before a column.

- **One name for each sheet,** with all its ranges, each address with `$`, the sheet's name as it is at the save, and its place in
  the saved order.
- **An address moves with its rows** (`engine/movingRanges.ts`). Each end of a range is a mark in the `ends` field of its row's or
  column's `custom`, which Univer moves along. A row added right under the last one isn't in the range, as in Excel.
- **When one end was deleted,** the range keeps its length from the other end, and reaches at least to the row that stood beside
  the end, which has a mark too: rows added inside before that are still printed. When both are gone, so is the range.
- **An end past the shown rows** has no row to sit on and is the number it was. A range of whole rows or columns stays one.
- **Any other text,** such as a formula, goes back as it stands. Only the name of a renamed sheet follows in it, and it goes when it
  names a sheet that was deleted.
- **A page break** is `breakAfter` on the row or column before it, and goes with that one.
