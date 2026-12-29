# Task 67: Sheets reads "no underline" and "no gridlines" in every way a file writes them

**Depends on:** none

**Builder:** Sonnet: one condition and one small rewrite of a tag, each with a neighbour in the code that does the
same.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

Some files say "no" in a way that Sheets misreads. Text marked as not underlined opens underlined, and a sheet whose
gridlines are off opens with gridlines. A save then writes the wrong answer into the file.

From the todo `sheets-what-the-file-shows-now-that-reads-worse`, points 4 and 5. Both were read in the code. Neither
was tried with a file.

- **"No underline".** A font can say `<u val="none"/>`. ExcelJS hands over the text "none", and `fontToStyle`
  (`apps/sheets/src/engine/xlsxMapping.ts:95`) takes any text that isn't empty for an underline. On a save,
  `styleToFont` (line 357) writes a real underline into the file.
- **"No gridlines".** The file format lets a program write a yes or a no as `1` and `0` or as `true` and `false`.
  ExcelJS knows only the digits for the view of a sheet
  (`node_modules/exceljs/lib/xlsx/xform/sheet/sheet-view-xform.js:105-110`). So `showGridLines="false"` reads as
  shown, and `readLayout` (`apps/sheets/src/engine/sheetLayout.ts:136`) never sees it.
- **Three more facts in the same tag** go the same way: hidden headings, a hidden ruler (both `"false"`) and a sheet
  from right to left (`"true"`). Sheets doesn't show these three. It keeps the headings and the direction for the save
  (`readView`, `sheetLayout.ts:46-57`), so with a word they are lost. The ruler is lost in both forms, because
  `FileView` (lines 24-27) doesn't name it.

LibreOffice writes the words. `lockInDigits` (`apps/sheets/src/engine/xlsxScan.ts:282-286`) is there for the same
reason: it turns the words of a cell's lock into digits before ExcelJS reads the file.

## Decisions

All settled. None is open.

- **"none" is no underline.** `fontToStyle` gives the cell no `ul` for it, so a save writes no `<u>` at all. That
  means the same. The rule counts for a cell and for a run inside its text, because both go through that function.
- **The words of a sheet's view become digits before ExcelJS reads the file,** beside `lockInDigits` and in its way.
  It is one place for all four facts, and `readLayout` stays as it is. The parts come from `sheetParts`, so a sheet is
  found by its name in the workbook and not by its file name.
- **Only the four misread answers are changed:** `showGridLines`, `showRowColHeaders` and `showRuler` with `"false"`,
  and `rightToLeft` with `"true"`. The other word already gives the right answer. So an ordinary file from
  LibreOffice, which has the words on every sheet, isn't packed again on opening.
- **The hidden ruler is kept like the hidden headings:** one more key in `FileView` and in `readView`. The window
  shows no ruler, as today.
- **No drawing.** What a person sees changes only to what the file says. Tasks 43, 46, 58 and 59 were built by the
  same rule.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts` (`fontToStyle`), `apps/sheets/src/engine/xlsxMapping.test.ts`
- `apps/sheets/src/engine/xlsxScan.ts` (beside `lockInDigits`, and its call in `inspectXlsx`)
- `apps/sheets/src/engine/sheetLayout.ts` (`FileView`, `readView`), `apps/sheets/src/engine/sheetLayout.test.ts`
- `corpus/wiki/sheets-layout.md`, `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/engine/cellLook.ts`, `apps/sheets/src/engine/lock.ts`, `apps/sheets/src/Sheets.tsx`

## What to do

1. Write the tests and see them fail. ExcelJS can't write these forms, so edit the part's XML in the test, as
   `apps/sheets/src/engine/lock.test.ts:105-118` does.
   - A cell with a double underline whose `<u val="double"/>` becomes `<u val="none"/>` in the workbook's
     `styles.xml`, and a run with the same in its `sharedStrings.xml`.
   - A sheet with hidden gridlines, one with hidden headings, one with a hidden ruler and one from right to left, each
     with the digit replaced by the word. One of them also has frozen panes.
   - A sheet whose tag says all four with the usual word.
2. Add the condition, the rewrite and the ruler.
3. Say on the two wiki pages what is read and why.

## Acceptance

- The cell and the run open without an underline, and the saved file has no `<u>` for them. A single, a double and an
  accounting underline open and are saved as today.
- Each of the four facts opens the same with the word as with the digit, and the saved file says it.
- For the sheet with the usual words, `inspectXlsx` gives back the very bytes it was given.
- "does not invent a style on a plain cell" and every test of `apps/sheets/src/engine/sheetLayout.test.ts` pass
  unchanged.
- An invented workbook with none of these, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. Deploy step: none. People get it when the system's app catalog moves to a newer commit.
