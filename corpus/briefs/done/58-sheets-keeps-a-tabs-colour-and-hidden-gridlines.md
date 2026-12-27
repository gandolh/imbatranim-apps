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

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 58). `readLayout` and `writeLayout` in
`apps/sheets/src/engine/sheetLayout.ts` read and write the tab's colour and the gridlines from Univer's own fields, and the rest
of the view from the sheet's `custom` field, as `view`.

- **openpyxl reads the same** before and after a save, straight and through Univer, from a file it wrote: a tab's RGB colour, a
  theme colour with a tint (as RGB), hidden gridlines with panes frozen at B2, a zoom of 80 with hidden headings, and a page
  break view at 60, 120 in the normal view, from right to left. The code before lost all of it but the frozen panes.
- **Set in Sheets**, a colour and hidden gridlines are in the saved file. A test sets both through Univer's own commands; its
  menus are part of the walk.
- **The window opens at 100%**, and a zoom chosen in it isn't written.
- **`view` holds one number more** than the brief names: the zoom of the normal view, which a file in the page break view has
  beside its own.
- **Before and after.** An invented workbook with none of them, saved by the code before and by this one, straight and through
  Univer: every part is byte for byte the same but `docProps/core.xml`, which has the time.

**Tests.** Four in `sheetLayout.test.ts` and one in `univerKeeps.test.ts`. Four failed on the code before; the fifth holds that the
window doesn't take the file's zoom.

**Beside the brief.** `hexToArgb` moved from `xlsxMapping.ts` to `palette.ts`, because the layout needs it too, and `readLayout` gets
the palette from its one caller.

**The running app.** One walk takes tasks 55 to 59, after the last, with the captures; what it found is in the outcome of
[task 59](59-sheets-keeps-rotated-raised-and-double-underlined-text.md).
**Checks run:** `npm run check:fast` and the tests of Sheets. The full `npm run check` runs once for tasks 55 to 59, at their end.
**Checks skipped:** Excel and LibreOffice, as neither was at hand; a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
