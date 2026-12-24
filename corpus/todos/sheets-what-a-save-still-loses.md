---
title: Sheets, what a save still loses
created: 2026-12-23
status: promoted
tags: [sheets]
---

# Sheets, what a save still loses

Promoted on 2026-12-24 to [task 43](../briefs/done/43-sheets-keeps-excels-theme-colours.md), [task
44](../briefs/done/44-sheets-keeps-error-values-and-the-look-of-empty-cells.md), [task
45](../briefs/todo/45-a-csv-number-is-saved-as-it-was-written.md), [task
46](../briefs/done/46-sheets-keeps-default-heights-groups-and-very-hidden-sheets.md), [task
47](../briefs/done/47-a-formula-in-a-cell-with-a-link-stays-a-formula.md), [task
48](../briefs/blocked/48-the-sheets-warning-names-hidden-unused-rows.md) (waits for its drawing), [task
49](../briefs/done/49-newer-excel-functions-compute-and-are-saved-by-excels-names.md), [task
50](../briefs/todo/50-an-array-formula-stays-an-array-formula.md), [task
51](../briefs/todo/51-a-link-stays-on-its-cell-through-a-save.md) and [task
52](../briefs/blocked/52-the-sheets-warning-no-longer-names-links.md) (waits for its drawing).

Briefs 36 and 38 made a save keep every cell as it is shown, and the layout. Their builders listed what is still lost
without a word ([sheets-app.md](../wiki/sheets-app.md), "Still lost on opening" and "Not kept"). Each line below was
read in the code on 2026-12-23, not run. Five briefs, smallest first; each starts by reproducing its loss with a file
that ExcelJS or openpyxl writes.

1. **Excel's theme colours.** `engine/xlsxMapping.ts:99`, `:119` and `:149` read only `color.argb`. A colour from
   Excel's own palette is `{ theme, tint }`, so a header's fill and font colour are gone on opening, a border turns
   black, and the save writes the file without them. This is the most visible one: most files made in Excel use the
   palette. To settle: read the workbook's theme part, which ExcelJS keeps as raw XML, and turn theme and tint into
   RGB. The save then writes RGB.
2. **A cell's own value and look.** An error that no formula made arrives from ExcelJS as `{ error }` and falls
   through to `return {}` at `xlsxMapping.ts:191`: the cell opens empty. `eachCell({ includeEmpty: false })` at `:215`
   skips a cell with a fill or a border and no value. In a CSV, `NUMERIC` at `csv.ts:56` takes `+5` as the number 5,
   so a phone number written with a plus loses it; a leading zero already keeps the text (`:63`).
3. **The layout that has no place yet.** A sheet's default row height (ExcelJS reads it; Univer's snapshot has
   `defaultRowHeight`), and a very hidden sheet, which `xlsxMapping.ts:235` and `:345` turn into a hidden one. Grouped
   rows and columns and "hide all unused rows" have no place in the snapshot: they join the list the warning names on
   opening (`engine/xlsxScan.ts`, `SHEET_EVIDENCE`), like a formula in a cell with a link, which ExcelJS drops before
   the mapping sees it.
4. **An array formula.** The spilled cells aren't in Univer's snapshot. To find out first: what an array formula from
   Excel looks like after opening, and what Excel shows for one saved by Sheets, where only the first cell carries the
   formula.
5. **Links.** The warning names them and a save keeps the words only. Sheets loads no link plugin today. Keeping a
   link through a save needs a place for the address beside the cell, and is the largest of the five.

Not a loss: a web address typed into a cell is text before and after.
