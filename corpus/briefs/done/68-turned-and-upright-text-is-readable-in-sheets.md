# Task 68: Turned text that wraps can be read in Sheets

**Drawing:** design/68-turned-and-upright-text-is-readable-in-sheets/, approved 2026-12-30. The owner said yes to
turned text that wraps and no to upright text ("today reads better"): text whose letters stand one under the other
stays as it is. Where a number here and the drawing differ, the drawing wins.

**Depends on:** 67, which changes the same file.

**Builder:** Opus: what the window shows and what the file keeps go apart, and a person's own change must win.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

Turned text that also wraps can't be read well in Sheets in a low row. It runs over empty neighbours and is cut at a
filled one: at the cell's left edge for 90 degrees, at its right edge for 45 and -90. In the drawing's row of 40 px
three headers lose 9 of 25, 10 of 26 and 5 letters. In a row fitted to its text, 87 px, nothing is lost. After this
such a cell opens level and wrapped inside its cell, and a save still writes the turn that the file had.

Text whose letters stand one under the other shows as one word lying on its side. The owner saw the proposal for it
on 2026-12-30 and said no, because today reads better. It stays as it is, and nothing in this task changes it.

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

- **A cell with an angle and a wrap opens level and wrapped.** Univer breaks a word that is longer than its line, so
  in a narrow column the letters come a few at a time, one line under the other.
- **Upright text stays as it is today,** with a wrap and without one, in every script. That is the owner's no of
  2026-12-30: in a column of 36 px the proposal broke "TOTAL" into "TOT" and "AL", and the word on its side reads
  better.
- **Not the other way, the angle without the wrap.** Whoever wrapped the text knew that it doesn't fit on one line. In
  one turned line its end would be cut by the row.
- **An angle without a wrap stays as it is today.** Univer draws it well.
- **The style of a whole row or column goes by the same rule** as a cell's.
- **The file's angle is kept in `own`** as one new key. The save writes it back together with the wrap, which the
  file had.
- **What a person sets in Sheets wins.** Any `tr` on the cell is a person's choice, an angle of 0 too, because a cell
  read this way has none. Then the kept turn isn't written, and the wrap is saved as the window has it. When a person
  turns the wrap off, the turn stays and the file gets no wrap.
- **"Clear format" takes the kept turn away,** as it does with everything in `own`. Clearing the text doesn't.
- **A cell that a person turns and wraps in the window is drawn by Univer as today** until the file is opened again.
  The app changes nothing while somebody works.
- **The heights of rows follow the rules of today.** A row with a height in the file has it. One without is fitted to
  its wrapped text (`rowsToFit`, `apps/sheets/src/engine/univer.ts:58-65`), like every wrapped cell. Level lines need
  less height than a turned block, so such a row opens lower than today: 50 px instead of 87 in the drawing's sheet.
  That was shown with the drawing and accepted.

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
   - Opened: 45, 90 and -90 with a wrap. Each has the wrap, no `tr` and the kept angle. The test at
     `apps/sheets/src/engine/xlsxMapping.test.ts:406-415` stays as it is: upright text is read and saved as today.
   - Saved without a change: the same alignment as in the file.
   - Saved after a person set an angle, set it to 0, took the wrap off, cleared the text, and cleared the format.
   - Upright text, with a wrap and without one, and an angle without a wrap: as today.
   - Through Univer's own `save()`: typing into the cell, a row added above, and a deleted row brought back by undo.
2. Change the reading and the writing.
3. Break two rules, one at a time: the angle of 0 that a person set, and the rule that leaves upright text alone. Each
   turns a test red. Put them back.
4. Say on the wiki page what opens level and why.

## Acceptance

- The built page or picture is captured beside the pictures in
  `design/68-turned-and-upright-text-is-readable-in-sheets/`, and the outcome names every difference.
- The built window is captured beside the drawing's pictures, at the same sizes, in light and dark. The outcome names
  every difference.
- openpyxl reads the same angles, upright letters and wraps before and after a save, straight and through Univer.
- Upright text looks as it did before this task, in a picture taken before and one after.
- No text of the drawing's sheet is drawn over a neighbouring cell.
- An invented workbook without turned text, saved by the code from before and by this one, is byte for byte the same
  in every part but the one with the time.
- `npm run check` exits 0. Deploy step: none. People get it when the system's app catalog moves to a newer commit.

## The drawing

The Sheets window at its own size, 900x560, and a phone, 390x844. Light and dark. Today beside the proposal. The owner
answered for the two kinds apart: yes to turned text that wraps, no to upright text. So columns E and F of this
sheet stay as they are today. The proposed pictures still show them level: that half was not approved.

A second set of pictures has row 1 at 40 px, at 60 px and without a height of its own, with the same headers. It was
added on 2026-12-29, because at 110 px today's fault hardly shows.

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

## Outcome

Built 2026-12-30, in the commit whose subject ends in (brief 68). `cellToUniverStyle` in `apps/sheets/src/engine/xlsxMapping.ts`
gives Univer an angle only when the text doesn't wrap. `lookReader` in `apps/sheets/src/engine/cellLook.ts` keeps the angle that was
left out as `turn` in `own`, and `writeLook` writes it while the cell has no `tr`. The style of a whole row or column is read by the
same function. Nothing of the sketch's half about upright text was built.

**Tests.** Eleven in `cellLook.test.ts` and one in `univerKeeps.test.ts`. Four failed on the code before: 45, 90 and -90 opened level
with the angle kept, and the style of a whole column and row. The others hold what must stay: a person's angle, an angle of 0,
upright letters, the wrap turned off, the words gone, upright text with a wrap and without one, an angle on one line, and through
Univer's own save typing, clearing, "clear format", a row above and a deleted row brought back. The test of the angles in
`xlsxMapping.test.ts` is unchanged.

**The two rules, broken on purpose.** With an angle of 0 counted as no choice, two tests failed. With upright text that wraps opened
level, one did.

**Read with openpyxl.** An invented workbook that openpyxl wrote, with 12 kinds of angle, upright letters and wraps on words, on
numbers and on an empty cell, has the same angle, upright letters, wrap and place in each of its 36 cells after a save, straight and
through Univer.

**Before and after.** An invented workbook without turned text, but with wrapped cells, a wrapped column, indents, a hatched fill, a
link, a merge and an open cell, saved by the code before and by this one, straight and through Univer: every part is byte for byte
the same but `docProps/core.xml`, which has the time.

**Beside the drawing.** The window and the phone were captured in light and dark, before and after, with row 1 at 110, 60 and 40 px,
fitted, and beside empty cells. The new captures aren't in the design folder, whose README says that nobody edits it later.

- The pictures of before are the drawing's, to the pixel.
- Columns B to D are the approved ones, to the pixel, wherever row 1 has a height in the file.
- **"TOTAL" in E and F lies on its side,** where the proposed pictures show it level. That half wasn't approved. In every picture
  whose row has a height, E and F are the ones of before, to the pixel.
- **The row without a height opens at 55 px,** where the drawing shows 50 and the code before gave 87. "TOTAL" on its side is as long
  as that; the three level lines alone need 50. Everything under the row stands 5 px lower than drawn.
- No text of the drawing's sheet is over a neighbouring cell. In the row of 40 px the first of the three lines loses its top, as
  drawn.

**Checks run:** `npm run check:fast`, exit 0, and the three test files, 105 tests passed.
**Checks skipped:** the full `npm run check`, which runs once before the push; Excel and LibreOffice, as neither was at hand; a look
inside the OS.
**Owner steps:** none. It reaches people with the OS's next pin.
