---
summary: The layout that Sheets keeps through a save (split from sheets-save.md on 2026-12-27) - widths, heights, merges, frozen panes, tab colours, gridlines, the file's zoom, hidden rows, columns and sheets, groups and the mark beside a closed one, a sheet's own default height, the style of a whole column or row - and the table of what sits in Univer's `custom` fields. Read before changing `engine/sheetLayout.ts` or adding a `custom` field.
updated: 2026-12-29
---

# The layout that a save keeps in Sheets

What a save keeps of a cell is in [sheets-save.md](sheets-save.md). The code wins where this page and it disagree.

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
- A tab's colour and hidden gridlines are in Univer's own `tabColor` and
  `showGridlines`, from the file or from its menus (2026-12-27). A theme's colour
  is saved as RGB, like a cell's.
- The file's zoom is kept in `view` and not applied: the window opens at 100%,
  because the number was chosen for another program and screen. A zoom chosen in
  the window isn't saved. ExcelJS has all of `view` and the frozen panes in one
  entry of `views`, which is written only for a sheet that has one of them.
- A file may say the yes and no of a sheet's view in digits or in words, and
  LibreOffice writes the words. ExcelJS knows only the digits (2026-12-29): with a
  word, hidden gridlines, headings and ruler read as shown, and a sheet from right
  to left as one from the left. `viewInDigits` in `engine/xlsxScan.ts` turns these
  four into digits before ExcelJS reads the file. The other word of each already
  reads right and stays, so an ordinary file from LibreOffice isn't packed again
  on opening.
- Undoing a width runs no `sheet.command.`. An undo counts as an edit when one
  of its mutations ran, so Ctrl+Z with nothing to undo leaves Save off.

**What Univer has no word for** sits in the `custom` field it leaves to the app
(2026-12-25). A row's or column's moves with it when another is added above.

| On | Field | Says |
|---|---|---|
| the workbook, a sheet | `lock` | its lock, see [sheets-paper.md](sheets-paper.md) |
| the workbook | `about` | its author, title and the rest, see [sheets-save.md](sheets-save.md) |
| a row, a column | `outlineLevel` | its level in a group, 1 to 7 |
| a row, a column | `collapsed` | the group beside it is closed |
| a row, a column | `style` | the file's style for all of it, in the form of a cell's |
| a sheet | `ownRowHeight` | `defaultRowHeight` is the file's own |
| a sheet | `veryHidden` | hidden by a macro's author, not in Excel's list |
| a sheet | `summaryBelow`, `summaryRight` | `false` when a group's summary is on the other side |
| a sheet | `view` | the file's zoom, hidden headings, hidden ruler, right to left and page view |
| a sheet | `paper`, `fitToPage` | how it is set up for paper, see [sheets-paper.md](sheets-paper.md) |
| a sheet | `printArea`, `printTitles`, `breaksPastShown` | its printed cells, see the same page |
| a sheet | `editableRanges` | what some people may edit in a locked sheet, see the same page |
| a row, a column | `ends`, `breakAfter` | a range begins or ends here, a page ends after it, see the same page |
| a cell | `error` | its word is an error, see [sheets-save.md](sheets-save.md) |
| a cell of a CSV | `written` | the number's own characters in the file |
| a cell | `spills` | its array has as many cells as results, see the same page |
| a cell | `link` | the address, the place and the tip of its link |

What a cell's look has beyond Univer's words is in its style, under `own`, see [sheets-save.md](sheets-save.md).
A cell's `ref` is Univer's own field, see the array formula in [sheets-save.md](sheets-save.md).

- A default height counts only with `customHeight` in the file. Nearly every
  Excel file names 15 or 14.4, which nobody chose. ExcelJS drops that attribute,
  so `engine/xlsxScan.ts` reads it from the sheet's own part. It writes it for
  every height but 15, which is saved as 15.001.
- The snapshot can't tell that a sheet was shown and hidden again, so
  `engine/univer.ts` notes it and drops `veryHidden` from the snapshot.
- ExcelJS marks a row as collapsed when its level reaches `outlineLevelRow`. The
  save writes that one above the highest level used, 7 at most.
- The mark beside a closed group (2026-12-27), where Excel draws its plus, is read
  from the sheet's own part, as ExcelJS drops it. On saving, each row and column
  gets a `collapsed` of its own on the ExcelJS object, which takes the place of
  the rule above. Columns get an `equivalentTo` of their own too: ExcelJS joins
  neighbours that are alike but for the mark.
- The mark is written while a row or column of the group is hidden. The group is on
  the side that `summaryBelow` and `summaryRight` say, up to the first one whose
  level isn't deeper than the marked one's. The mark right after the sheet's last
  row or column is kept too, though the window doesn't show that one.

**The style of a whole column or row** (2026-12-27) isn't given to Univer as the column's own, which would paint the cells that
the file has plain. The window doesn't show it.

- On saving, a cell takes the look of its row, else of its column, under its own look. `engine/styledLines.ts` marks each cell
  that the file has in such a column or row with `plain` under the app's own key (see [sheets-save.md](sheets-save.md)), and a
  marked one takes nothing. Sheets without a styled column or row get no marks.
- ExcelJS drops an empty cell without a style, which the file has there so that it is plain. Those are read from the sheet's part,
  and saved with a style that says nothing.
- ExcelJS takes a column's style as one object. Its fill or font set by itself goes to every cell of the column.
- Only what is inside the shown size is read. A file often formats all 16,384 columns.

Not kept: "hide all unused rows" (`zeroHeight`), which ExcelJS can't write. The
warning on opening names it as "hidden unused rows", after the filters. A sheet
that says "0" or "false" isn't named, as some programs write that on every sheet.
