# Task 65: The Sheets warning names sparklines

**Blocked by:** the owner's yes to its drawing on the design board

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

The bar's list is in `apps/sheets/src/engine/xlsxScan.ts:3-69`, and `lossyWarning` (line 268) makes the sentence.
"Charts" are found by their parts of the package, and a sparkline has no part: it stands in the sheet's own XML, in
the extension list. Shown by a script on 2026-12-27: a file with a sparkline opens with no warning, and the saved file
has none.

## To draw first

The warning bar over the grid in Sheets, light and dark, for two files:

1. One that has only sparklines: "This workbook contains sparklines, which Sheets cannot save. Saving will write the
   cells and lose it."
2. One that also has charts and filters: "This workbook contains charts and sparklines, which Sheets cannot save.
   Saving will write the cells and lose them. It will also lose filters."

The same sentence comes in the notification on opening. The end of the sentence is today's: one kind of loss says "it"
and several say "them", also for "charts" alone, as in brief 48's drawing. The bar's look, its icon and its X don't
change.

## Decisions

All settled. None is open.

- **The new word is "sparklines",** in the group of losses that touch the content, right after "charts".
- **It is named, not kept.** A sparkline holds the addresses of the cells it draws and of its own cell, and a wrong
  one after a moved row would show other numbers without a sign.
- **It counts when a sheet's XML has a sparkline in it,** and not when it has only an empty group.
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

- The built bar is captured beside the drawing's pictures, light and dark, and the outcome names every difference.
- The two sentences are the drawn ones.
- A file without sparklines gets the warning it gets today, word for word, and every test of `lossyWarning` passes
  unchanged.
- `npm run check` exits 0.
