# Task 43: Sheets keeps Excel's theme colours

**Depends on:** none.

**Builder:** Sonnet: one lookup from a palette, used in three places of the reader.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A workbook made in Excel opens in Sheets without most of its colours. Excel writes a colour from its own palette as a
number in the workbook's theme, and Sheets reads only colours written out as RGB. So a header's fill is gone, its
white text turns black, a coloured border turns black, and the next save writes the file like that. No warning names
it.

`apps/sheets/src/engine/xlsxMapping.ts` reads `color.argb` alone, for the font (line 99), the fill (line 119) and the
border (line 149). ExcelJS gives a theme colour as `{ theme, tint }`, and a colour of the older numbered palette as `{
indexed }`.

Shown by a script on 2026-12-24, with a file that openpyxl wrote: white bold text on theme colour 4 opens as bold
only, a fill of theme colour 4 with a tint and a fill of numbered colour 13 are gone, and a border in theme colour 5
is black.

## Decisions

All settled. None is open.

- **The theme comes from the file's own theme part** (xl/theme/theme1.xml in the package). `inspectXlsx` in
  `apps/sheets/src/engine/xlsxScan.ts:121` has the package open already and hands the text out. ExcelJS holds the same
  text only in a private field.
- **The numbers follow Excel's order:** 0 is the light 1 colour, 1 dark 1, 2 light 2, 3 dark 2, 4 to 9 the six
  accents, 10 and 11 the two link colours. The first two pairs are swapped against their order in the file. A system
  colour counts by its `lastClr`. With no theme part, the colours of the theme that ExcelJS writes are used.
- **The tint is computed in whole numbers:** hue, lightness and saturation on a scale of 240, the lightness cut to a
  whole number after the tint, then back to RGB. For eight tinted accents a script got exactly the colours Excel's
  palette is known for, where fractions were one or two steps off. No Excel was at hand to measure them. A grey is
  computed plainly, from its one value.
- **Dark 1 without a tint as a font colour stays unsaid when it is black.** It is the colour of every ordinary cell in
  an Excel file. Said out loud, each plain cell would carry a style, and `isDefaultFont` (line 104) would no longer
  know the default font.
- **The numbered colours ride along:** 0 to 63 from the fixed list of the file format, or from the file's own
  `indexedColors` in its styles when it has one. 64 and 65 mean "automatic" and stay unsaid, so an ordinary border is
  black as today.
- **The save writes RGB.** Someone who changes the workbook's theme in Excel later doesn't change these cells with it.
  The wiki page says so.
- **A save never writes less than today:** a colour that can't be found is left out, as now. Values, formulas and
  formats aren't touched.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts` (the colours), `apps/sheets/src/engine/xlsxScan.ts` (only what `inspectXlsx`
  hands out)
- A new module and its test for the palette in `apps/sheets/src/engine/`
- `apps/sheets/src/engine/fidelity.test.ts`, `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/sheetLayout.ts`, `apps/sheets/src/engine/csv.ts`, the warning's words

## What to do

1. Reproduce the loss first. Write a file with ExcelJS or openpyxl that has white text on an accent, a light tint, a
   dark tint, a border and a run of rich text in a theme colour, and a numbered fill. See the test fail.
2. Write the lookup with its table of known values, then use it in the three places. Rich text runs go through the
   same `fontToStyle`.
3. Take theme colours out of "Still lost on opening" in `corpus/wiki/sheets-app.md` and add the note about RGB.

## Acceptance

- With the theme that openpyxl writes: theme 4 reads as 4F81BD, with tint 0.7999816888943144 as DCE6F1 and with -0.249977111117893
  as 366092. Theme 5 with -0.249977111117893 is 963634. Theme 0 with -0.1499984740745262 is D9D9D9.
- The numbered colours 8 to 63 equal openpyxl's own list, `openpyxl.styles.colors.COLOR_INDEX`.
- Opened, saved and read with openpyxl, the file has those colours as RGB, for font, fill, border and run.
- A plain cell of an Excel-like file still opens without a style: "does not invent a style on a plain cell" passes
  unchanged.
- On a copy of an invented workbook with values, formulas, formats, widths, heights, merges and hidden parts, a save
  from before the change and one from after it, both read with openpyxl, differ only in colours.
- One capture in a browser of the file from step 1, looked at in light and in dark: the header is readable in both.
- `npm run check` exits 0.

## Outcome

Built 2026-12-24, in the commit whose subject ends in (brief 43). `engine/palette.ts` turns a theme colour with its tint, a
numbered colour or an RGB one into RGB, and `xlsxMapping.ts` asks it for the font, the fill, the border and a run.
`inspectXlsx` hands out the theme's XML and the styles' XML, whether or not it takes parts out of the file.

Decided while building:

- A black dark 1 stays unsaid whatever its tint, since a darker black is the same black.
- A theme colour written in a way other than RGB or a system colour, `prstClr` for one, counts as not found.

**Tests.** 20 failed first, against a reader of RGB alone. 17 rules were broken once each and caught; one of them, the
palette of a file that also has parts taken out, was missed at first and got its test.

**Read back with openpyxl,** two invented workbooks saved by the code from before and by this one:

- One with values, formulas, formats, widths, heights, merges and hidden parts, its colours all in RGB: nothing differs, and
  every part is the same byte for byte but the time in `docProps/core.xml`.
- One with theme and numbered colours: 68 of 82 facts differ, each a colour. White on 4F81BD in the header, DCE6F1 and
  366092 for the tints, 963634 for the border and the run, D9D9D9 for the tinted white, FFFF00 for number 13. The numbers 8
  to 63 equal openpyxl's `COLOR_INDEX`; 64 and 65 stay without a fill.

**In a browser** the header is readable in light and in dark. In dark, Univer turns the colours round itself: black text on
the accent.

A tinted grey is computed from its one value, as decided. For Excel's 2013 grey accent that may be one step off; no Excel was
at hand to look.

**Checks run:** `npm run check:fast` and the tests of `apps/sheets`. The full `npm run check` runs once for this run's
tasks, at its end; the last one's outcome has the result.
**Checks skipped:** a walk in the OS; Excel, which wasn't at hand.
**Owner steps:** the apps' release.
