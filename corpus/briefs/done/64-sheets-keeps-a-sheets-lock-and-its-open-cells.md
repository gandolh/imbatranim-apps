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

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 64). `inspectXlsx` reads the three elements, and the new
`apps/sheets/src/engine/lock.ts` keeps a sheet's and writes them back. The cells' marks are in `apps/sheets/src/engine/cellLook.ts`.

- **openpyxl reads the same** lock, password, permissions, open cells, hidden formula and open column before and after a save,
  straight and through Univer, in three files: a locked form with the older kind of password and permission to format, one with the
  newer kind, made with ExcelJS, and one that says `true` in place of `1`, with a range that some people may edit and a lock on the
  workbook. A form with a merged open field is in each. The code before lost the lock in all three, and in the last one every
  open cell too.
- **The password of the original opens the saved file's sheet,** in the older and the newer kind, and another word doesn't. This was
  checked with the known check for each kind, written as a script, because LibreOffice wasn't at hand.
- **LibreOffice says `locked="false"`,** and ExcelJS knows "0" only. A form from it would have come back locked with every open cell
  closed. The words become digits before ExcelJS reads the styles.
- **A merged field's other cells** keep "not locked" too, because Excel's own files say it of each cell.
- **An open cell that is emptied and typed into again is still open,** and so is a cell typed into the open column, a bold one too, and
  a row that was deleted and brought back.
- **With a row added above,** the range that some people may edit covers the same cells.
- **An empty lock on the workbook** (`<workbookProtection/>`), which openpyxl writes into every file, isn't kept.
- **The window has no word for the lock** and a person can type into any cell, as decided.
- **Before and after.** An invented workbook without a lock, saved by the code before and by this one, straight and through Univer:
  every part is byte for byte the same but `docProps/core.xml`, which has the time.

**Tests.** 11 in the new `lock.test.ts` and one in `univerKeeps.test.ts`. 10 failed on the code before; two hold that a sheet without a
lock gets none, and that single cells are open, which came with task 62.

**The rules of tasks 60 to 64, broken on purpose:** 20, one at a time, and each was caught by a test.

**The walk of tasks 60 to 64,** in a browser with the workers, on a copy of the code. The saved files were read with openpyxl.

- **The opened files look the same** before and after these tasks: captures of the five files, by the code from before task 60 and by
  this one, are the same in every point. No bar came up in any.
- **Task 60:** a cell typed into and a save: the set-up of all three sheets and the links are as in the file.
- **Task 61:** a hatched cell that got a red fill is solid red in the file. One that was cleared with Delete and typed into again has
  its pattern. An indented cell that was centred has no indent. A deleted row brought back by undo has its pattern, and a pasted cell
  its indent.
- **Task 62:** a number typed into the column with the number format has it, "5%" typed into the filled column has the fill and its
  percent sign, and with a column added before them each style is one column further.
- **Task 63:** with a row added at the top, the area, the repeated rows and the break are one row further. With the area's last row
  deleted it covers every row that it had. With the sheet dragged to the first place, each area is on its own sheet.
- **Task 64:** as above, with a row added at the top of the form and one deleted and brought back.

**Seen and left:** typing an address into the box over the grid can switch Save on, before these tasks too.

**Checks run:** the full `npm run check`, once for tasks 60 to 64, after the last change of the code: exit 0, 1573 tests passed and 3
skipped, none of them of these tasks.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
