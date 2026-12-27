---
title: Sheets, what a save drops without a word
created: 2026-12-24
status: promoted
tags: [sheets]
---

# Sheets, what a save drops without a word

Promoted on 2026-12-27 to [task 55](../briefs/done/55-a-sheets-name-never-stops-a-workbook.md), [task
56](../briefs/done/56-sheets-keeps-a-workbooks-author-and-title.md), [task
57](../briefs/done/57-the-mark-beside-a-closed-group-stays.md), [task
58](../briefs/done/58-sheets-keeps-a-tabs-colour-and-hidden-gridlines.md), [task
59](../briefs/done/59-sheets-keeps-rotated-raised-and-double-underlined-text.md), [task
60](../briefs/todo/60-sheets-keeps-how-a-sheet-is-set-up-for-paper.md), [task
61](../briefs/todo/61-sheets-keeps-the-cell-looks-it-cannot-show.md), [task
62](../briefs/todo/62-sheets-keeps-the-style-of-a-whole-column.md), [task
63](../briefs/todo/63-sheets-keeps-print-areas-repeated-rows-and-page-breaks.md), [task
64](../briefs/todo/64-sheets-keeps-a-sheets-lock-and-its-open-cells.md) and [task
65](../briefs/blocked/65-the-sheets-warning-names-sparklines.md) (waits for its drawing).

Found while [tasks 43 to 52](../briefs/done/43-sheets-keeps-excels-theme-colours.md) were written, by opening and
saving invented workbooks with the repo's own reader and writer and reading the result with openpyxl. A workbook that
has one of these opens without a warning, and one save takes it out of the file. None of it is in a task yet.

1. **The two a person would miss most:** a sheet's protection with a cell's "unlocked" mark, and the print settings
   (print area, repeated title rows, header and footer, landscape). A form that was locked can be typed over after a
   save, and a sheet that was set up for paper prints as a plain grid.
2. **How a cell looks:** indent, text rotation, fill patterns, double underline, superscript, and centring across
   cells.
3. **How a sheet looks:** a tab's colour, hidden gridlines, the zoom, and the style of a whole column.
4. **What the file says about itself:** its author and title.
5. **Two smaller ones, seen by the builder of tasks 43 to 47:** the mark beside a closed group ("collapsed") isn't
   kept, and ExcelJS puts it on every row of a group seven levels deep. A sheet whose name has more than 31 characters
   loses its own default row height, because ExcelJS cuts the name before the two are compared.

To settle, item by item: keep it through a save, or name it in the bar that warns about losses. New words in that bar
need a drawing. A save never writes less than it does today.
