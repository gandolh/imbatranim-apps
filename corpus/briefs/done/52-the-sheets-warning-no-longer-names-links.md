# Task 52: The Sheets warning no longer names links

**Drawing:** design/52-the-sheets-warning-no-longer-names-links/, approved 2026-12-25. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 51.

**Builder:** Sonnet: one entry out of the warning's list and its tests, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Once a save keeps the links, the bar on opening is wrong about them: it says "This workbook contains hyperlinks, which
Sheets cannot save." For a workbook that has nothing else to lose, the whole bar and its notification go away.

"hyperlinks" is in the lists of `apps/sheets/src/engine/xlsxScan.ts:12`, `:27`, `:40` and `:63`, and `lossyWarning`
(lines 176-187) makes the sentence from them.

## To draw first

Two files in Sheets, light and dark, today beside the new state:

1. A workbook whose only loss was links: no bar and no notification, and the grid starts where it starts for any other
   file.
2. A workbook with charts and links: "This workbook contains charts, which Sheets cannot save. Saving will write the
   cells and lose it."

## Decisions

All settled. None is open.

- **Links are named only when a save would lose one.** Corrected 2026-12-25: the first builder found that a save still loses a
  link on a cell without a value, because task 51 gives such a cell none. Nobody sees that link in Sheets, but Excel shows it, so
  its loss is still said. The same holds for a link whose address can't be written, and for more links than a sheet may have.
  The bar then has today's words, letter for letter. For every other workbook links are gone from the bar, as drawn.
- **The parsed workbook decides it, not the scan of the XML.** Only after `attachLinks` is it known which links found a cell with a
  value. A link over a range counts as kept when each of its cells with a value has it and at least one does.
- **The test that every reported loss is a real one stays,** and links join the tests of what survives.
- **Nothing that is saved changes.**

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the lists), `apps/sheets/src/engine/links.ts`,
  `apps/sheets/src/engine/xlsxMapping.ts` (only where the links are attached and the list is handed on), and the tests
  beside them
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/Sheets.tsx`, what a save writes

## What to do

1. Move the links of the old fixture from the test of what is lost to the test of what survives, and see it pass
   before the list changes.
2. Take the feature out of the lists.
3. Capture the two files of the drawing.

## Acceptance

- The built page or window is captured beside the pictures in `design/52-the-sheets-warning-no-longer-names-links/`,
  and the outcome names every difference.
- The two captures match the drawing.
- A workbook with a link on an empty cell has today's bar, whether that cell is formatted or not in the file at all. A test holds
  it, and one that a workbook with every link on a cell with a value has none.
- For a workbook without links the warning is word for word the one of today.
- The old fixture, `apps/sheets/src/engine/__fixtures__/fidelity.xlsx`, opened and saved, has its link when openpyxl
  reads it.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 52). The scan of the XML no longer looks for links.
`attachLinks` in `apps/sheets/src/engine/links.ts` says whether a save keeps every link of a sheet, and `parse` in
`xlsxMapping.ts` puts "hyperlinks" in the list, in its old place, when it doesn't.

- **Links are named** when no cell of a link's range has a value, when its address or its place can't be written, when a later
  link takes one of its cells, and when a sheet has more than Excel's limit. The words are the ones of before.
- **For every other workbook they aren't.** One with nothing else to lose has no bar and no notification.
- **What a save writes is the same.** `inspectXlsx` asked the list whether it had to take the links out for ExcelJS; it now asks
  the links themselves.

**Beside the drawing.** The two files were captured in light and dark at the drawing's size: no bar for the one with links
alone, and the drawn sentence for charts and links, 26 pixels high as before. One difference, not in the bar: in the drawing's
dark picture with the bar, "A1" and "Item" are missing from the formula bar and row 1's words sit a pixel lower, probably
because it was taken a moment earlier. A third file, with a link on an empty cell, shows the bar and notification of before.

**Links read with openpyxl** after opening and saving: the one of the old fixture is there, and so are a web address, a mail
address, a part of a page, a file, a place in the workbook with its tip, one on a formula and one on a second sheet. One on an
empty cell isn't, and is named.

**Tests.** The link of the old fixture moved to what survives, and that test passed before the list changed. Four old tests
expected links in the list and now expect none. 17 more: six open and save a workbook, for a link on an empty cell with a
format, on a cell that isn't in the file, on a range with some and with only empty cells, for links that are all kept, and for
the place in the order; eleven are for `attachLinks`. Each was seen to fail, on the code before or with links only taken out of the
scan. 17 rules were broken one at a time, and each was caught.

**Left as it is:** a tip that can't be written is dropped from its link without a word. Valid XML can't hold
such a sign.

**Checks run:** the full `npm run check`, which exited 0, after the last change of the code.
**Checks skipped:** Excel, as none was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
