# Task 58: Sheets keeps a tab's colour, hidden gridlines and the zoom

**Depends on:** 57, which changes the same file.

**Builder:** Sonnet: two facts into fields Univer has, and the rest into one mark.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A save in Sheets takes the colour off every tab, shows the gridlines again and puts the zoom back to 100. It does so
also when the colour or the gridlines were set in Sheets itself, from its own menus.

`readLayout` and `writeLayout` (`apps/sheets/src/engine/sheetLayout.ts:42` and `:126`) know nothing of them. ExcelJS
reads and writes all three: as `tabColor` in the sheet's properties and in the first entry of `views`, which the save
fills only for frozen panes (line 154). Univer's snapshot has `tabColor` and `showGridlines`, and its menus set them.
Shown by a script on 2026-12-27 with a file from openpyxl; that a colour set in Sheets is lost was read in the code.

## Decisions

All settled. None is open.

- **The tab's colour and the gridlines go into Univer's own fields.** The window then shows them as the file has them,
  in the way it has shown the file's colours and heights since briefs 43 and 46. No word, button or message changes.
- **A theme colour becomes RGB** through the palette, as every other colour does.
- **The zoom is kept and not applied.** It goes into the sheet's `custom` field as `view`, with hidden row and column
  headings, right to left and the page view. The window opens at 100% as today, because the number was chosen for
  another program and another screen.
- **A zoom chosen in the window isn't written.** It belongs to the window, as today.
- **`views` is written only for a sheet that has one of these or frozen panes,** and holds both together.
- **A save never writes less than today:** frozen panes are written as now.

## Files you OWN

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/sheetLayout.test.ts`
- the wiki page that holds Sheets' layout

## Files you must NOT touch

- `apps/sheets/src/engine/xlsxScan.ts`, `apps/sheets/src/Sheets.tsx`

## What to do

1. Make a file with openpyxl: a tab with an RGB colour, one with a theme colour, one with hidden gridlines and frozen
   panes, and one at 80% with hidden headings.
2. Read them, then write them.
3. In the running app, colour a tab and hide the gridlines from Univer's menus, save, and read the file.

## Acceptance

- openpyxl reads the same colours (the theme one as RGB), gridlines, zoom and headings before and after a save, and
  the frozen panes are where they were.
- The colour and the gridlines set in the running app are in the saved file, and Save was on after each.
- One capture in a browser, light and dark: the tab has its colour, and the sheet without gridlines has none.
- An invented workbook with none of them, saved by the code from before and by this one, is byte for byte the same in
  every part but the one with the time.
- `npm run check` exits 0.
