# Task 55: A sheet's name never stops a workbook from opening or being saved

**Depends on:** none.

**Builder:** Opus: it changes sheet names inside formulas, where a mistake breaks a person's workbook.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Some sheet names stop a workbook altogether. A file with a sheet name of more than 31 characters doesn't open in
Sheets, nor does one with a sheet called "History". And a person can make a workbook in Sheets that can't be saved any
more, by naming a sheet "History" or by copying a sheet with a long name.

ExcelJS refuses these names with an error (`parse` and `serialize` in `apps/sheets/src/engine/xlsxMapping.ts:221` and
`:381` pass them on). Shown by a script on 2026-12-27 with the repo's own reader and writer:

| Name | Opening | Saving |
|---|---|---|
| "History" | fails, "is protected" | fails |
| 40 characters | fails, "already exists" | the name is cut to 31, and a formula that names the sheet keeps the long one |
| two names with the same first 31 characters | fails | fails, "already exists" |

The second row's opening fails because ExcelJS cuts the name, sees that it isn't the one it was given, and then finds
the sheet itself under the cut name.

In the window Univer refuses a typed name that is too long, that has a sign Excel forbids or that is taken. "History"
it takes. A copied sheet is called "(Copy)" after the old name with no look at the length, so the copy of a sheet with
a name of 31 characters is cut back to that very name, and every save fails from then on. Read in Univer's code.

The todo said that a sheet with a long name loses its own default row height. It can't: such a file doesn't open.

## Decisions

All settled. None is open.

- **One function gives a workbook's sheets the names that Excel takes,** from their names in order. Up to 31
  characters stay as they are. A longer one is cut to 31. One that is reserved ("History", in any case) or taken after
  the cut gets a space and a number at its end, inside the 31. A sign that Excel forbids becomes `_`, and an
  apostrophe at either end goes. A name that Excel takes never changes.
- **It runs on opening, before anything reads a name:** the names go into the workbook's part that `inspectXlsx`
  (`apps/sheets/src/engine/xlsxScan.ts:201`) hands on. ExcelJS and the maps by sheet name (links, own row heights,
  spilling arrays) then all see the same one.
- **It runs again on saving,** for a name that was typed in Sheets or made there by a copy.
- **Formulas and links to a place in the workbook follow,** with and without quotes around the name, never inside a
  text in quotes. `apps/sheets/src/engine/extent.ts` has the pattern for a reference already.
- **The window shows the name that the file will have, once it is opened.** Until then a name given in Sheets stays on
  its tab as it is.
- **No word is added.** A workbook that failed opens now, and a save that failed is made.
- **A save never writes less than today:** a workbook whose names Excel takes is saved byte for byte as before.
- **The wiki page gets room first:** "The layout" in `corpus/wiki/sheets-save.md` moves whole to a page of its own,
  because the page has 177 lines, the lint allows 200, and the briefs after this one add to it.

## Files you OWN

- A new module and its test in `apps/sheets/src/engine/`
- `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/engine/xlsxMapping.ts` (the names and the formulas), and
  their tests
- `corpus/wiki/sheets-save.md`, a new wiki page for the layout, `corpus/index.md` through the lint's `--index`

## Files you must NOT touch

- The warning's list and words, `apps/sheets/src/engine/sheetLayout.ts`, `vendor/`

## What to do

1. Make the files with openpyxl: a name of 40 characters with a default row height of 30 and a formula on a second
   sheet that names it, one called "History", and two with the same first 31 characters. See each fail to open.
2. Write the function with a table of names, then use it on opening and on saving.
3. Rename in formulas and in link places.
4. Split the wiki page, with no line dropped.

## Acceptance

- The three files open. Saved and read with openpyxl, each sheet has a name of 31 characters at most, all are
  different, and the formula names a sheet that is there.
- The sheet with the long name keeps its default row height of 30.
- In the running app, a sheet renamed to "History" and a copy of a sheet with a name of 31 characters: the workbook is
  saved both times and opens again.
- `="History"&A1` keeps its text.
- An invented workbook with values, formulas, formats, colours, widths, heights, merges, links, groups and hidden
  parts, saved by the code from before and by this one, is byte for byte the same in every part but the one with the
  time (core.xml), straight and through Univer.
- `npm run check` exits 0. No Excel is at hand: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 55). `sheetNames` in the new `apps/sheets/src/engine/sheetNames.ts`
gives each sheet a name that Excel takes. `inspectXlsx` puts the names into the workbook's part before anything reads it, and
`serialize` asks for them once more on saving. Formulas and links follow in both.

- **The number** begins at 2: "History 2". A name that Excel takes is given out first, so an earlier sheet whose long name is
  cut to it gets the number.
- **Two names that differ only in capitals** stopped a workbook too. The second gets a number.
- **A reference over several sheets** (`History:Now!A1`) follows at both ends. A renamed sheet stands in quotes in a formula.
- **A link with an address** keeps its place as it is, because that is a place in another file. One whose address begins with
  `#` is a place in this workbook, and follows.
- **Two more changes in the code:** `escaped` moved from `links.ts` to `xlsxScan.ts`, where the names need it, and the list of
  sheets is read right when a name has a `>` in it.

**Files made with openpyxl** (a name of 40 characters with a default height of 30, a sheet "History", two names with the same
first 31 characters) all failed to open on the code before. Now they open, and openpyxl reads after a save, straight and through
Univer: names of 31 characters at most, all different, each formula on a sheet that is there, and the height of 30.
`="History"&A1` keeps its text.

**Before and after.** An invented workbook with values, formulas, formats, colours, widths, heights, merges, links, groups and
hidden parts, saved by the code before and by this one, straight and through Univer: every part is byte for byte the same but
`docProps/core.xml`, which has the time.

**Tests.** 35 in `sheetNames.test.ts`: a table of names, formulas and links that follow or stay, and four that open and save
a whole workbook. Those four failed on the code before.

**The wiki.** "The layout" moved whole to `corpus/wiki/sheets-layout.md`, with the table of `custom` fields. Its three "see
above" name the page now.

**The running app.** One walk takes tasks 55 to 59, after the last; what it found is in the outcome of
[task 59](59-sheets-keeps-rotated-raised-and-double-underlined-text.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 55 to 59, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
