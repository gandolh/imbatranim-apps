# Task 64: Sheets keeps a sheet's lock and the cells left open in it

**Depends on:** 62 and 63. Without them a save would bring the lock back and leave open cells behind it, and the form
couldn't be filled.

**Builder:** Opus: a mistake here locks a person out of their own form, or drops a password without a word.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A form is often a locked sheet with a few open cells. After one save in Sheets the lock is gone and every cell can be
typed over, in Excel too. The marks of the open cells are gone as well, so locking the sheet again locks all of it. No
warning comes.

`serialize` in `apps/sheets/src/engine/xlsxMapping.ts:381-426` writes neither the sheet's `sheetProtection` nor a
cell's protection. Shown by a script on 2026-12-27 with a file from openpyxl.

ExcelJS alone would keep the lock and lose the password: it reads the newer kind only, and openpyxl writes the older
one. It also takes `sheet="true"` for no lock at all, because it knows "1" only. A lock on the workbook's own list of
sheets and the ranges that some people may edit are lost too, and ExcelJS has no place for either.

## Decisions

All settled. None is open.

- **The sheet's `sheetProtection` element is carried as it stands in the file,** like the page settings, with the
  password in either form and every permission. It sits in the sheet's `custom` field and goes back to its place in
  the format's order.
- **The workbook's own lock (`workbookProtection`) is carried the same way,** when it says anything.
- **A cell's "not locked" and "formula hidden" sit under the app's own key in its style.** They then stay when
  somebody empties an open cell with Delete and types again. In the `custom` field they would go, and the cell would
  be locked after the save.
- **A whole column that is not locked** comes with the column's style, and a cell typed into it takes that on.
- **Ranges that some people may edit** (`protectedRanges`) move with their rows in the way print areas do. Their names
  and passwords are carried as they are.
- **Sheets doesn't act on the lock.** A person can type into any cell in the window, as today. The lock is kept for
  the programs that know it.
- **No word is added:** nothing is lost any more, so the bar has nothing to name.
- **A save never writes less than today.**

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the reading), `apps/sheets/src/engine/xlsxMapping.ts`, the modules of the
  carried elements, of the ranges that move and of the app's own style key, and their tests
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/Sheets.tsx`, the warning's list and words

## What to do

1. Make the files: with openpyxl a locked sheet with a password, open cells, a cell with a hidden formula, a whole
   open column and permission to format; the same with the newer kind of password, made with ExcelJS; and one with
   `true` in place of `1`, with a range that some people may edit and with a lock on the workbook, put into the XML by
   hand.
2. Read and write the three elements, then the cells' marks.

## Acceptance

- openpyxl reads the same lock, password, permissions, open cells and open column in each file before and after a
  save, straight and through Univer.
- In the running app an open cell is emptied with Delete, typed into and saved: it is still open in the file. So is a
  new cell in the open column.
- The password of the original opens the saved file's sheet: LibreOffice, or the known check for each kind of password
  written as a script. The outcome says which.
- With a row added above, the range that some people may edit covers the same cells.
- An invented workbook without a lock, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.
