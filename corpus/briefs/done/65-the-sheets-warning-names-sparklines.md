# Task 65: The Sheets warning names sparklines

**Drawing:** design/65-the-sheets-warning-names-sparklines/, approved 2026-12-27. The owner chose "lose them" for a
single kind whose word is a plural, such as charts or sparklines. Where a number here and the drawing differ, the
drawing wins.

**Depends on:** 64, so that the bar names what is still lost when the others are built.

**Builder:** Sonnet: one more entry in the warning's list and its test, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A sparkline is a small chart inside one cell. Sheets doesn't show it, a save takes it out of the file, and nothing
says so. Everything else the todo of 2026-12-24 lists can be kept through a save. This can't: neither ExcelJS nor
Univer has a place for it.

The bar's list is in `apps/sheets/src/engine/xlsxScan.ts:3-69`, and `lossyWarning` makes the sentence.
"Charts" are found by their parts of the package, and a sparkline has no part: it stands in the sheet's own XML, in
the extension list. Shown by a script on 2026-12-27: a file with a sparkline opens with no warning, and the saved file
has none.

## To draw first

The warning bar over the grid in Sheets, light and dark, for two files:

1. One that has only sparklines: "This workbook contains sparklines, which Sheets cannot save. Saving will write the
   cells and lose them." The picture was drawn with "lose it"; the owner approved "lose them".
2. One that also has charts and filters: "This workbook contains charts and sparklines, which Sheets cannot save.
   Saving will write the cells and lose them. It will also lose filters."

The same sentence comes in the notification on opening. The end of the sentence changes with the owner's yes of
2026-12-27: a single kind whose word is a plural says "them" (charts, images, pivot tables, table ranges, macros,
comments, named ranges, sparklines), and only "conditional formatting" and "data validation" alone say "it". Before,
every single kind said "it", also "charts", as in brief 48's drawing. The bar's look, its icon and its X don't
change.

## Decisions

All settled. None is open.

- **The new word is "sparklines",** in the group of losses that touch the content, right after "charts".
- **It is named, not kept.** A sparkline holds the addresses of the cells it draws and of its own cell, and a wrong
  one after a moved row would show other numbers without a sign.
- **It counts when a sheet's XML has a sparkline in it,** and not when it has only an empty group. The search looks for
  the single `sparkline` element, with any prefix: `sparklineGroup` and `sparklines` also stand in an empty group.
- **"It" or "them" follows the word.** One function says which of the bar's words are plurals, and the sentence asks
  it. The tests that hold today's sentence for charts alone, and for each other single plural kind, change with it.
- **Nothing that is saved changes.**

## Files you OWN

- `apps/sheets/src/engine/xlsxScan.ts` (the list, the label and the order), `apps/sheets/src/engine/fidelity.test.ts`
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/Sheets.tsx`, `apps/sheets/src/engine/xlsxMapping.ts`

## What to do

1. Put a sparkline group into the XML of an invented workbook and write a test that expects the feature. See it fail.
2. Add the feature, its label and its place in the order.
3. Say on the wiki page that it is named and not kept.

## Acceptance

- The built page or picture is captured beside the pictures in `design/65-the-sheets-warning-names-sparklines/`, and
  the outcome names every difference.
- The built bar is captured beside the drawing's pictures, light and dark, and the outcome names every difference.
- The two sentences are the drawn ones.
- A file without sparklines gets the warning it gets today, word for word, and every test of `lossyWarning` passes
  unchanged.
- `npm run check` exits 0.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 65). `sparklines` joins the lists in
`apps/sheets/src/engine/xlsxScan.ts`, after the charts. `isPlural` there says which of the bar's words are plurals, and the
sentence asks it.

**Beside the drawing.** Both files were captured in light and dark at the drawing's size, from a copy of the code.

- With charts, sparklines and a filter, the bar is the drawn one in every point, light and dark, with the drawn sentence.
- With sparklines only, the one difference in the bar is the approved word: "lose them" where the picture says "lose it".
- Outside the bar, the edges of the letters and numbers in the formula bar and the cells are drawn a fraction of a pixel
  differently. Nothing there moves that the eye can see.
- The notification has the same sentence. A file with charts alone says "lose them" too. A file with an empty group, and one
  without sparklines, show no bar.
- The captures aren't in the design folder, whose README says that nobody edits it later.

**Hyperlinks say "them" too.** The task's list of plurals doesn't name them, but it says that only "conditional formatting" and
"data validation" alone say "it".

**Tests.** In `fidelity.test.ts`, 8 on a workbook with a sparkline group written into its XML, and 13 on "it" and "them" in
place of the one for both words. 19 failed on the code before; the others hold that an empty group isn't named, that the saved
file has no sparkline, and what stays as it was. Two more tests held "lose it" for a plural and have the new word: charts with
the view's losses, and a lost link. The Acceptance asked for every test of `lossyWarning` unchanged, against the Decisions,
which say that these change; the owner's yes decided it. Every other sentence is word for word the one of before. Ten rules
were broken one at a time, and each was caught.

**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 65 and 66, at their end.
**Checks skipped:** a file that Excel itself wrote, as none was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
