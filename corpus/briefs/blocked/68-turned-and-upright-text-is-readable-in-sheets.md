# Task 68: Turned text that wraps and upright text can be read in Sheets

**Blocked by:** the owner's yes to its drawing on the design board

**Depends on:** 67, which changes the same file.

**Builder:** Opus: what the window shows and what the file keeps go apart, and a person's own change must win.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

Two kinds of turned text can't be read well in Sheets. Turned text that also wraps spills over its neighbours and is
cut at the cell's left edge, and text whose letters stand one under the other shows as one word lying on its side.
After this both open level and wrapped inside their cell, and a save still writes the turn that the file had.

From the todo `sheets-what-the-file-shows-now-that-reads-worse`, points 1 and 3. Both were seen in the walk of task
59, which gave Univer the file's angles. Before it, such cells opened level.

- `cellToUniverStyle` (`apps/sheets/src/engine/xlsxMapping.ts:134-137`) gives Univer the wrap (`tb`) and the angle
  (`tr`) together, and `{ a: 0, v: 1 }` for upright letters. Univer draws the two badly: it lays the wrapped lines out
  as wide as the cell and then turns the whole block.
- **Univer can't draw upright Latin letters.** Its code turns the word by 90 degrees and then turns every letter by 90
  degrees too (`_fillText`, `node_modules/@univerjs/engine-render/lib/es/index.js:21628-21643`). Only Chinese,
  Japanese and Korean letters are left standing. There is no setting for it.
- The save already has a place for a look that Univer has no word for: `own` inside a cell's style
  (`apps/sheets/src/engine/cellLook.ts:20-33`), written back by `writeLook` (line 138) where the person hasn't chosen
  otherwise.

## Decisions

All settled. None is open.

- **Such a cell opens level and wrapped.** That holds for an angle together with a wrap, and for upright letters with
  or without one. Wrapped, because a cell with upright letters is usually narrow and level text would be cut at the
  next filled cell. Univer breaks a word that is longer than its line, so in a narrow column the letters still come a
  few at a time, one line under the other.
- **Not the other way, the angle without the wrap.** Whoever wrapped the text knew that it doesn't fit on one line. In
  one turned line its end would be cut by the row.
- **An angle without a wrap stays as it is today.** Univer draws it well.
- **Upright text with Chinese, Japanese or Korean letters stays as it is today,** because Univer does draw those
  upright. The test looks for one such letter in the cell's text with the Unicode scripts Han, Hiragana, Katakana and
  Hangul. The style of a whole row or column has no text and goes by the first rule.
- **The file's turn is kept in `own`** as one new key: the turn itself (an angle or "vertical") and whether the file
  wrapped the text. The save writes the turn back, and the wrap only when the file had it.
- **What a person sets in Sheets wins.** Any `tr` on the cell is a person's choice, an angle of 0 too, because a cell
  read this way has none. Then the kept turn isn't written, and the wrap is saved as the window has it. When a person
  turns the wrap off, the turn stays and the file gets no wrap.
- **"Clear format" takes the kept turn away,** as it does with everything in `own`. Clearing the text doesn't.
- **A cell that a person turns and wraps in the window is drawn by Univer as today** until the file is opened again.
  The app changes nothing while somebody works.
- **The heights of rows follow the rules of today.** A row with a height in the file has it. One without is fitted to
  its wrapped text (`rowsToFit`, `apps/sheets/src/engine/univer.ts:58-65`), like every wrapped cell.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts` (`cellToUniverStyle` and its call in `cellToUniver`),
  `apps/sheets/src/engine/xlsxMapping.test.ts`
- `apps/sheets/src/engine/cellLook.ts` (`OwnLook`, `lookReader`, `writeLook`),
  `apps/sheets/src/engine/cellLook.test.ts`
- `apps/sheets/src/engine/univerKeeps.test.ts`
- `corpus/wiki/sheets-save.md`

## Files you must NOT touch

- `apps/sheets/src/engine/univer.ts`, `apps/sheets/src/engine/sheetLayout.ts`,
  `apps/sheets/src/engine/styledLines.ts`, `apps/sheets/src/Sheets.tsx`

## What to do

1. Write the tests and see them fail.
   - Opened: 45, 90 and -90 with a wrap, and upright with and without one. Each has the wrap, no `tr` and the kept
     turn. In the test at `apps/sheets/src/engine/xlsxMapping.test.ts:406-415` the line for "vertical" moves here.
     What a person's own `v: 1` is saved as stays there.
   - Saved without a change: the same alignment as in the file, with a wrap only where the file had one.
   - Saved after a person set an angle, set it to 0, took the wrap off, cleared the text, and cleared the format.
   - Upright with Japanese letters, and an angle without a wrap: as today.
   - Through Univer's own `save()`: typing into the cell, a row added above, and a deleted row brought back by undo.
2. Change the reading and the writing.
3. Break three rules, one at a time: the wrap that the file didn't have, the angle of 0, and the test for the letters.
   Each turns a test red. Put them back.
4. Say on the wiki page what opens level and why.

## Acceptance

- The built window is captured beside the drawing's pictures, at the same sizes, in light and dark. The outcome names
  every difference.
- openpyxl reads the same angles, upright letters and wraps before and after a save, straight and through Univer.
- No text of the drawing's sheet is drawn over a neighbouring cell.
- An invented workbook without turned text, saved by the code from before and by this one, is byte for byte the same
  in every part but the one with the time.
- `npm run check` exits 0. Deploy step: none. People get it when the system's app catalog moves to a newer commit.

## The drawing

The Sheets window at its own size, 900x560, and a phone, 390x844. Light and dark. Today beside the proposal. The owner
answers for the two kinds apart: turned text that wraps, and upright text. A no to one of them leaves that one as it
is today, and the brief is built for the other.

One made-up workbook, `harvest.xlsx`, with one sheet, "Kilos". Row 1 is 110 px high. Cell A1 is selected, so no
picture has a blue frame over the cells that matter.

- **A1,** 130 px wide, level: "Orchard".
- **B1,** 90 px wide, 45 degrees and wrapped: "Kilos picked in the first week".
- **C1,** 90 px wide, 90 degrees and wrapped: "Kilos picked in the second week".
- **D1,** 90 px wide, -90 degrees and wrapped: "Kilos picked in the third week".
- **E1,** 36 px wide, upright letters, no wrap: "TOTAL".
- **F1,** 90 px wide, upright letters, no wrap: "TOTAL".
- **G1,** 90 px wide, 45 degrees, no wrap: "Notes". It is the same in both pictures and stands there to show that.
- **Rows 2 to 5:** "North orchard", "South orchard", "River side" and "Old trees" in A, and whole numbers between 80
  and 900 in B to F, so every header has filled neighbours.

On the phone the same sheet from column A on, scrolled once so that E and F are seen.
