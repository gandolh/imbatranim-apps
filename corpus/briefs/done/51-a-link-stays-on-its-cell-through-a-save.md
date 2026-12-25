# Task 51: A link stays on its cell through a save

**Depends on:** 47, which takes the links out of the XML before ExcelJS reads it.

**Builder:** Opus: the links are written into the finished package by hand, and a wrong part makes a file that Excel
wants to repair.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Sheets keeps the words of a link and drops its address. A list of a hundred linked names is a list of a hundred names
after one save. The warning on opening says so, but the file is still damaged.

ExcelJS can't carry the links. It reads the address of a web link and drops its place, its tip, and every link that
only names a place in the workbook. It writes a link only on a cell of text, so a number or a formula would turn into
words. Shown by scripts on 2026-12-24.

Univer has a plugin for links. Sheets doesn't load it, and this brief doesn't either: it would bring buttons and a
hover card.

## Decisions

All settled. None is open.

- **A link sits in its cell's `custom` field:** address, place, tip. Checked by script: it stays when a person types
  new words in the cell, it moves when a row is inserted above, and it goes when the cell is cleared.
- **The links are read from the sheet's own XML and its relationships,** in the step that takes them out for ExcelJS.
  The function that finds a sheet's part by its name is there from 46.
- **A link over a range goes on each cell of the range that the file has,** and is written as one link a cell.
- **They are written after ExcelJS has made the file:** the package is opened once more, each sheet that has links
  gets its `hyperlinks` element in the place the format asks for (after `dataValidations`, before `printOptions` and
  `pageMargins`), and its relationships get one entry a web address. A workbook without links isn't opened again.
- **Every address is escaped for XML,** and one that isn't readable in the file is left out.
- **A cell without a value gets no link.** Nobody sees a link in Sheets, so one on an emptied cell would be a surprise
  in Excel.
- **Nothing new is shown.** The words look as they do today. Following or editing a link is another idea.
- **The warning still names links until 52.** Until then it warns of a loss that doesn't happen, which harms nobody.
- **A save never writes less than today:** every cell's value, formula and format is written by ExcelJS as now, and
  the links only add.

## Files you OWN

- A new module and its test for the links in `apps/sheets/src/engine/`
- `apps/sheets/src/engine/xlsxScan.ts` (only what `inspectXlsx` hands out), `apps/sheets/src/engine/xlsxMapping.ts`
  (where cells are made and where the file is finished)
- `apps/sheets/src/engine/fidelity.test.ts`, `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- The list of features and the words of the warning, `apps/sheets/src/Sheets.tsx`, `apps/sheets/package.json`: no
  plugin is added

## What to do

1. Reproduce the loss first with a file from openpyxl: a web link with a tip, one with a place at its end, a link to a
   cell of another sheet, a mail address, a link over three cells, one on a formula, and an address with `&` and
   quotes in it.
2. Read them into `custom`, then write them. Test the order of the elements in the sheet's XML.
3. Walk it: open the file, type new words in one linked cell, clear another, insert a row above, save, open again.
4. Say in `corpus/wiki/sheets-app.md` where a link is kept and how it is written.

## Acceptance

- Opened and saved without an edit, the file from step 1 read with openpyxl has every link on its cell, with address,
  place and tip, and the formula is still a formula.
- After the walk: the link moved with its row, the new words have the old address, and the cleared cell has no link.
- ExcelJS opens the saved file too, and so does Sheets itself.
- A workbook with 5,000 links saves in at most half a second more than the same one without. The outcome note has both
  times.
- On a copy of an invented workbook without links, a save from before the change and one from after it have the same
  parts, byte for byte.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 51). The links are in `apps/sheets/src/engine/links.ts`:
`attachLinks` on opening, `writeLinks` on the finished file.

- `inspectXlsx` hands out each sheet's `hyperlinks` element and its relationships, in the step that takes them out for
  ExcelJS. `attribute` in `xlsxScan.ts` now reads numbered signs (`&#39;`) too, which other programs write.
- An address is read out of the XML's escapes and put back into them once. Tested with `&`, with quotes and with an address
  that has `&amp;` in it as its own text. One with a sign that no file can hold is left out.
- An address that several cells share is one entry in the relationships.
- A sheet gets 65,530 links at most, Excel's limit. More than that can only come from a link over a very long range, which
  is written as one link a cell; Excel would offer to repair such a file.

**Walked** in a browser, on a copy of the code, with a file from openpyxl (a web link with a tip, one with a place, one to
another sheet, a mail address, one over three cells, one on a number, one on a formula, one with `&` and quotes, one escaped
before): new words typed in one cell, another cleared, a row added above, saved, opened again, saved again. Read with
openpyxl after both saves, every link was on its cell with address, place and tip, the cleared cell had none, and the
formula was a formula. ExcelJS opened both files. **No Excel was at hand.**

**5,000 links:** a save takes 451 ms with them and 226 ms without (the middle one of seven each, with an address and a tip
of its own in each link).

**Before and after.** An invented workbook without links, saved by the code before and after, straight and through Univer:
63 facts read by openpyxl, none different, and every part byte for byte the same but `docProps/core.xml`, which has the
time. The same for the workbook with array formulas from task 50.

**Tests.** 22 new ones, 20 of which failed first against a stub; the other two hold what a stub does as well. 24 rules were
taken out or loosened one at a time, and each made a test fail. Six tests from before rested on a link being lost and
were changed to expect it on its cell and in the saved file: five in `fidelity.test.ts`, one in `xlsxMapping.test.ts`.

**Checks run:** the full `npm run check`, exit 0, over tasks 53, 50 and 51 together (typecheck, lint, format, conventions,
tests), after the last change to the code.
**Checks skipped:** Excel; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
