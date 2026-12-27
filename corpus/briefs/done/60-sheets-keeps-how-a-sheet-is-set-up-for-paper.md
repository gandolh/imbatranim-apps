# Task 60: Sheets keeps how a sheet is set up for paper

**Depends on:** 59, only so that one builder at a time works on what a save writes.

**Builder:** Opus: it writes into the saved file's XML after the library, in an order that Excel insists on.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A sheet that somebody set up for printing prints as a plain upright grid after one save in Sheets. The save drops
landscape, the paper's size, the margins, "fit to one page wide", centring, printed gridlines, and the header and
footer. No warning comes.

`serialize` (`apps/sheets/src/engine/xlsxMapping.ts:381`) makes a new workbook, and ExcelJS writes its own defaults.
Shown by a script on 2026-12-27 with a file from openpyxl. ExcelJS alone keeps all of it, but it adds a first page
number of 1 to every sheet and says that it counts, so a workbook of several sheets would start each at page 1.

The app already opens the saved package a second time to put links in: `writeLinks` in
`apps/sheets/src/engine/links.ts:78`.

## Decisions

All settled. None is open.

- **The sheet's own elements are carried as they stand in the file:** `printOptions`, `pageMargins`, `pageSetup` and
  `headerFooter`. They hold no cell's address, so nothing in them has to move with a row. What ExcelJS or this app has
  no word for stays in them too.
- **They sit in the sheet's `custom` field as `paper`,** text by element name, and `inspectXlsx` reads them from the
  sheet's part.
- **After ExcelJS has written the file, each takes the place of the library's element of that name,** or goes to its
  place in the format's fixed order. One function does that for any element, and `withHyperlinks` uses it too. The
  package is opened once for links and elements together, and not at all when there is neither.
- **"Fit to page" is set through ExcelJS,** because it is an attribute of the sheet's properties, which the library
  writes.
- **The reference to a printer's own settings goes** (`r:id` on `pageSetup`), because that part isn't in the saved
  file.
- **A picture in a header isn't kept.** The bar names it already, as an image.
- **A sheet whose file says nothing of these is saved as today.**
- **Nothing new is on the screen.** A save never writes less than today.

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the reading), `apps/sheets/src/engine/links.ts` (the second opening),
  `apps/sheets/src/engine/xlsxMapping.ts`, and a new module with its test for the elements
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- The warning's list and words, `apps/sheets/src/engine/sheetLayout.ts`

## What to do

1. Make a file with openpyxl: landscape on A4, narrow margins, one page wide and as many as needed high, centred,
   printed gridlines, a header with "&" in its text, a footer with the page number, another header on the first page,
   and a first page number of 3. A second sheet is plain, and a third has links as well.
2. Read the elements, then write them.

## Acceptance

- openpyxl reads the same page settings, margins, options, headers and footers on each sheet before and after a save,
  straight and through Univer, and the links are where they were.
- The second sheet has no first page number after the save.
- LibreOffice makes a PDF of the saved file with the pages, the direction and the header of a PDF of the original. If
  LibreOffice isn't at hand, say so, and check the order of the elements against the format's list by hand.
- An invented workbook with plain sheets, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0. No Excel is at hand: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 60). `inspectXlsx` in `apps/sheets/src/engine/xlsxScan.ts` reads the
four elements, the new `apps/sheets/src/engine/sheetElements.ts` finds one in a sheet's XML and puts one into its place, and
`writeLinks` in `apps/sheets/src/engine/links.ts` opens the written file once for links and elements.

- **openpyxl reads the same** before and after a save, straight and through Univer, from a file it wrote: landscape on A4, narrow
  margins, one page wide and as many as needed high, centred, printed gridlines, a header with "&" in its text and a font of its
  own, a footer with the page number, another header on the first page, and a first page number of 3. So for a plain sheet, and for
  one with two links, scaled to 70. The links are where they were. The code before lost all of it.
- **The plain sheet has no first page number.** Beside its margins it gets the page setup that ExcelJS writes for every sheet, as
  before: upright, 100%, one page by one, which count only where a sheet says that it fits its pages.
- **"Fit to page" beside a summary on the other side** would have been a file that Excel refuses: ExcelJS writes the two in the
  wrong order. They are put right.
- **An element that is exactly what ExcelJS writes for every sheet isn't kept.** Excel's own usual margins are that, and so is
  every sheet that Sheets saved before, so such a workbook isn't opened a second time.
- **Any attribute with a prefix goes,** not only `r:id`: the saved sheet doesn't declare the names that Excel's newer ones use.
- **The order of the elements** was checked against the format's list with a script, in every sheet of the saved files.
- **Before and after.** An invented workbook with plain sheets, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time. openpyxl writes margins of its own
  into every sheet, so they were taken out of this file first. With them in, the three sheets differ in that one element, which
  now stays.

**Tests.** 16 in the new `sheetElements.test.ts` and one in `univerKeeps.test.ts`. 15 failed on the code before; two hold that a
plain sheet is saved as before and that the usual margins aren't kept.

**The running app.** One walk takes tasks 60 to 64, after the last; what it found is in the outcome of
[task 64](64-sheets-keeps-a-sheets-lock-and-its-open-cells.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 60 to 64, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand, so no PDF was made; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
