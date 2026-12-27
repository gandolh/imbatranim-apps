# Task 57: The mark beside a closed group stays through a save

**Depends on:** 56, only so that one builder at a time works on what a save writes.

**Builder:** Sonnet: one mark read and written, with the library's own rule switched off.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

When a group of rows is closed in Excel, the row beside it carries a mark that says so, and Excel draws a plus there.
A save in Sheets drops the mark. In a group seven levels deep the save puts it on every row of the group.

ExcelJS has no place for the mark. A row counts as closed when its level reaches the sheet's highest one, and
`collapsed` is worked out from that each time. The save writes the sheet's number one higher than used, to keep the
mark off the grouped rows (`levelsOf` in `apps/sheets/src/engine/sheetLayout.ts:112-115`), and at level seven there is
no higher one. Shown by a script on 2026-12-27: a file from openpyxl has the mark on the row under the group and loses
it.

## Decisions

All settled. None is open.

- **The scan reads the mark from the sheet's own XML,** from rows and columns, because ExcelJS drops it while reading.
- **It sits in the row's or column's `custom` field as `collapsed`,** which moves with it when a row is added above.
- **On saving, each row and column that is written gets a `collapsed` of its own on the ExcelJS object,** true with
  the mark and false without (`Object.defineProperty`). That takes the place of the library's rule. Tried on
  2026-12-27: the written XML has the mark on that row alone, and none on three rows of level seven.
- **The mark is written only while a row or column of the group beside it is hidden.** Sheets can show those rows, and
  then the group isn't closed.
- **A marked row without cells gets the height it is shown with,** as a grouped one does now, because ExcelJS leaves
  out a row that has neither.
- **`levelsOf` stays as it is,** so that no other file changes.
- **Nothing new is on the screen.** A save never writes less than today.

## Files you OWN

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/sheetLayout.test.ts`
- `apps/sheets/src/engine/xlsxScan.ts` (the reading), `apps/sheets/src/engine/xlsxMapping.ts` (the call)
- the wiki page that holds Sheets' layout

## Files you must NOT touch

- The warning's list and words, `apps/sheets/src/engine/csv.ts`

## What to do

1. Make three files with openpyxl: a closed group of rows, a closed group of columns with the summary on the other
   side, and a closed group at level seven.
2. Read the mark, then write it.

## Acceptance

- Opened and saved, openpyxl reads `collapsed` on the same rows and columns as before in all three files, and on no
  other.
- With the rows of the group shown in the window, the saved file has no mark.
- With a row added above, the mark is one row further down.
- An invented workbook without groups, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 57). `inspectXlsx` reads the mark from the sheet's own XML,
`readLayout` puts it into the row's or column's `custom` field as `collapsed`, and `writeLayout` gives each row and column
that it writes a `collapsed` of its own.

- **openpyxl reads the mark** on the same rows and columns as before a save, and on no other, straight and through Univer, in
  three files it wrote: two closed groups of rows, a closed group of columns with the summary on the left, and a group seven
  levels deep. The code before lost all of them, and marked the three rows of the last one.
- **With the group's rows shown** the file has no mark for it, and still the one of the other group.
- **With a row added above**, both marks are one row further down.
- **Which group is beside a mark** follows from the side that the sheet has its summaries on, and goes up to the first row
  or column whose level isn't deeper.
- **Columns needed one more thing.** ExcelJS writes neighbours with the same width as one, and the mark would have gone or
  spread. Each column that is written compares its mark too.
- **A group that ends with the sheet's last column or row** has its mark on one that the window doesn't show. It is kept,
  and the sheet doesn't grow.
- **Before and after.** An invented workbook without groups, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`. So is one with a group that isn't closed.

**Tests.** Six in `sheetLayout.test.ts` and one in `univerKeeps.test.ts`, which adds a row and shows the group. All seven failed on
the code before.

**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 55 to 59, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
