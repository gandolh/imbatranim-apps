# Task 69: The open tab of a coloured sheet is dark in the dark theme

**Drawing:** design/69-an-open-coloured-tab-is-dark-in-dark/, approved 2026-12-30. Where a number here and the drawing
differ, the drawing wins.

**Depends on:** none

**Builder:** Sonnet: one style rule on one element, with its colours read in a browser.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

In the dark theme the open tab of a sheet with a colour stands out as a white box with a blue name. Every other tab is
right. After this it has the same dark background and white name as an open tab without a colour, and keeps its
coloured line.

From the todo `sheets-what-the-file-shows-now-that-reads-worse`, point 2. It was seen in the walk of task 59. Since
task 58 the tabs have the colours of the file, so more people meet it.

It is Univer's own rule. `SheetBarItem` (`node_modules/@univerjs/sheets-ui/lib/es/index.js:21810-21840`) gives an open
tab a white background and a blue name, and adds the dark background and the white name only when the tab has no
colour. The coloured line under the name is a shadow in the element's own `style`.

## Decisions

All settled. None is open.

- **One style rule of ours, on the element that holds the grid** (`apps/sheets/src/Sheets.tsx:299`): Tailwind
  utilities that reach into the library's part, as `apps/docs/src/Docs.tsx:410` does for SuperDoc. Univer's stylesheet
  is copied byte for byte and isn't edited.
- **It is found by Univer's own marks:** an open tab (`aria-selected`) with `data-u-comp="slide-tab-item"` inside
  `.univer-dark`. No `dark:` variant, because that one follows the browser and not the desktop.
- **The colours are Univer's own two,** `--univer-gray-700` for the background and `--univer-white` for the name. They
  are what an open tab without a colour has, so the rule changes nothing there and needn't ask for the colour.
- **Both are marked as important.** The app's utilities sit in a CSS layer, and Univer's sheet has none, so it would
  win otherwise.
- **The coloured line stays,** in the sheet's colour, also when that is a dark one. The background and the bold name
  already say which tab is open.
- **Light doesn't change,** and neither does a tab that isn't open.
- **No unit test.** The tests run without the built stylesheet, so a test could only repeat the class name. The proof
  is the computed colours in a browser, before and after.

## Files you OWN

- `apps/sheets/src/Sheets.tsx` (the class of the grid's element)
- `corpus/wiki/stylesheets.md` (one line where it says how vendor parts follow the desktop)

## Files you must NOT touch

- `apps/sheets/src/engine/`, `apps/sheets/package.json`, `packages/shared/src/build/`

## What to do

1. In a browser, with the drawing's workbook in dark, read the computed background and colour of the open tab, once
   with a coloured sheet open and once with a plain one. Write them down: they differ.
2. Add the rule.
3. Read them again, in dark and in light, and once more after the theme was changed while the window was open.

## Acceptance

- The built page or picture is captured beside the pictures in `design/69-an-open-coloured-tab-is-dark-in-dark/`, and
  the outcome names every difference.
- In dark, the open tab has the same computed background and colour whether its sheet has a colour or not, and the
  coloured line is there.
- In light, and on tabs that aren't open, every computed colour is the one from before.
- The built window is captured beside the drawing's pictures, at the same sizes. The outcome names every difference.
- `npm run check` exits 0. Deploy step: none. People get it when the system's app catalog moves to a newer commit.

## The drawing

The Sheets window at its own size, 900x560, and a phone, 390x844, with the row of tabs also shown twice as large.
Dark, today beside the proposal. One picture in light, to show that it doesn't change.

One made-up workbook, `harvest.xlsx`, with a few numbers in the first cells and five sheets:

- **"Kilos",** no colour.
- **"North orchard",** red, #C81000.
- **"South orchard",** blue, #336699.
- **"Frost",** pale yellow, #FFD966.
- **"Cellar",** very dark blue, #1F3864. Its line is hard to see on a dark tab, and the picture shows how hard.

Four states of the row: "North orchard" open, "Frost" open, "Cellar" open, and "Kilos" open. The last is the same
today and proposed. It is what the others should look like.

## Outcome

Built 2026-12-30, in the commit whose subject ends in (brief 69). The element that holds the grid in
`apps/sheets/src/Sheets.tsx` has the two utilities of the Decisions, both important, and a comment that says why. The build's own
rule for `app.css` finds no fault with them.

**The colours of the open tab,** computed in a browser from the built app, at 900x560 and 390x844:

| Open sheet | Dark, before | Dark, now | Light, before and now |
| --- | --- | --- | --- |
| "North orchard", "Frost", "Cellar" | white, name `rgb(20, 62, 227)` | `rgb(39, 42, 47)`, name white | white, name `rgb(20, 62, 227)` |
| "Kilos" | `rgb(39, 42, 47)`, name white | the same | the same as the others |

- The line under the name has the sheet's colour in each case, and the name is bold.
- With the theme changed while the window was open, the tab followed, from dark to light and from light to dark.
- Every other computed value is the one from before: the tabs that aren't open in both themes, and all of light.

**Beside the drawing.** The window and the phone were captured in light and dark with the drawing's workbook, before and after. No
difference was found: "North orchard" and the row with each of the four sheets open match the originals of the drawing's pictures
to the pixel. The pictures in the folder are the same ones, compressed. The phone in light isn't in the folder; it is the same
before and after. The new captures aren't in the design folder, whose README says that nobody edits it later.

**Checks run:** `npm run check:fast`, exit 0.
**Checks skipped:** the full `npm run check`, which runs once before the push; a unit test, as the Decisions say why; a look inside
the OS.
**Owner steps:** none. It reaches people with the OS's next pin.
