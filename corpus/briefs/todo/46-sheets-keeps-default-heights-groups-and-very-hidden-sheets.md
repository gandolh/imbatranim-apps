# Task 46: Sheets keeps default heights, groups and very hidden sheets

**Depends on:** 44, which changes the same reader.

**Builder:** Sonnet: three more facts read and written, each in a field Univer keeps for the app.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A save drops three more parts of a sheet's layout, without a warning. A default row height that a person set goes back
to the usual one. Groups of rows or columns are dissolved. A sheet that a macro author hid for good ("very hidden",
not in Excel's list of hidden sheets) becomes an ordinary hidden one.

- `readLayout` and `writeLayout` in `apps/sheets/src/engine/sheetLayout.ts:21-48` and `:75-98` know nothing of a
  default height or of `outlineLevel`. ExcelJS reads and writes both.
- `apps/sheets/src/engine/xlsxMapping.ts:235` makes every state but "visible" a 1, and `:345` writes that as "hidden".

The todo says that groups have no place in Univer's snapshot. They have: rows, columns and sheets have a `custom`
field for the app's own use, as cells do. Checked by script on 2026-12-24: it is in the saved snapshot, and a row's
moves with the row when another is inserted above.

## Decisions

All settled. None is open.

- **What Univer has no word for sits in `custom`:** a group's level on its row or column, and on the sheet the "very
  hidden" mark, the mark that the default height is the file's own, and the two settings for where a group's summary
  stands.
- **The default height is taken only when the file says it was set** (`customHeight` in `sheetFormatPr`, as "1" or
  "true"). Nearly every Excel file names a default of 15 or 14.4 that nobody chose, and taking that would make every
  sheet's rows lower than they are now. Files from Google Sheets are known to say it was set (not tried here). Their
  rows then open at that height, as their column widths already do.
- **ExcelJS drops that one attribute,** so it is read from the sheet's own XML. `apps/sheets/src/engine/xlsxScan.ts`
  has it open. A small function there gives each sheet's part by its name, through the workbook's list and its
  relationships.
- **The save writes a default height only for a sheet with the mark.** Univer's snapshot always names one, 24 px, and
  other files must not get it.
- **A very hidden sheet that a person shows becomes visible,** and hidden again it is an ordinary hidden one.
- **`outlineLevelRow` and `outlineLevelCol` are written one above the highest level used, 7 at most.** ExcelJS marks a
  row as collapsed when its level reaches that number, so a lower one would mark every grouped row.
- **A grouped row without cells gets the height it is shown with,** as a hidden one does now
  (`apps/sheets/src/engine/sheetLayout.ts:86-87`). ExcelJS leaves out a row that has neither cells nor a height, and
  its level with it.
- **Sheets draws no brackets for groups.** Rows that a closed group hides stay hidden, as today. Nothing new is on the
  screen, apart from rows that have the height the file asks for.
- **"Hide all unused rows" isn't kept:** ExcelJS can't write it. 48 names it.
- **A save never writes less than today:** widths, heights, merges, panes and hidden parts are written as now.

## Files you OWN

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/sheetLayout.test.ts`
- `apps/sheets/src/engine/xlsxMapping.ts` (only the sheet's state), `apps/sheets/src/engine/xlsxScan.ts` (only the new
  function)
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- The warning's features and words in `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/engine/csv.ts`

## What to do

1. Reproduce the three losses first with a file from openpyxl: a default height of 30 set by hand, rows 16 to 18 in a
   closed group, columns G and H in an open one, and a very hidden sheet. Add a second file with an automatic default
   of 14.4.
2. Read them into `custom` and `defaultRowHeight`, then write them.
3. Move the lines from "Not kept" in `corpus/wiki/sheets-app.md`, and list there what `custom` holds.

## Acceptance

- Opened and saved without an edit, the first file read with openpyxl has the default height of 30, both groups with
  their levels, no row marked collapsed that wasn't, and `sheet_state` "veryHidden".
- The second file opens with rows as high as today, and its save names no default height of its own.
- With a row inserted above the group in the window, the group covers the same rows of text after a save.
- A sheet with a default of 18 points, which is Univer's own 24 px, keeps it.
- "keeps the merge, with its text in the first cell, and the frozen header, and warns about neither" passes unchanged.
- On a copy of an invented workbook with values, formulas, formats, widths, heights, merges and hidden parts, a save
  from before the change and one from after it, both read with openpyxl, differ only in those three things.
- `npm run check` exits 0.
