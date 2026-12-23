# Task 36: Sheets saves every cell as it is shown

**Depends on:** none.

**Builder:** Opus: two writers and one step in the engine, against the spreadsheet library's own cell forms.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

Sheets loses parts of what was typed when it saves. A formula filled down a column is saved as fixed numbers from the
third row on. A cell with a line break or one bold word is missing from the file. A date typed into a CSV is saved as
a number such as 46359. Nothing says so, and the open window still looks right.

Seen on 2026-12-23 in the running app, headless Chromium, with an `.xlsx` and a `.csv`:

- `=B1*C1` in D1, filled down to D5: D1 and D2 are saved as formulas, D3 to D5 as the constants 120, 200 and 300.
  Change an input in any program later and those three totals stay old.
- "line one", Alt+Enter, "line two" in A7, and "plain **bold**" in A12: neither cell is in the saved file.
- TRUE in B9 is saved as the number 1.
- In a CSV, 2026-12-03 is saved as `46359`, 10:30 as `0.4375`, and a cell with two lines as an empty field.

`serialize` in `apps/sheets/src/engine/xlsxMapping.ts:285-292` and `univerToCsv` in
`apps/sheets/src/engine/csv.ts:125-129` read only `f` and `v` of a cell. Univer keeps the rest elsewhere:

- A filled or pasted formula is stored once, with an id in `si`. The other cells have the same `si` and no `f`.
- Text with a line break or with mixed styles is stored in `p`, and `v` is null.
- A boolean is `v: 1` with `t: 3`.

The tests never see this, because they build their cells by hand with `f` and `v`.

## Decisions

All settled. None is open.

- **The engine expands shared formulas before it hands out a snapshot.** Univer's formula facade has
  `moveFormulaRefOffset(formula, columns, rows)`, on the object `univer.ts` already gets from `getFormula()`. The
  offset is counted from the cell that holds both `f` and `si`. The two writers then only ever see `f`.
- **An `si` whose first cell isn't in the snapshot stops the save with a message** and leaves the file alone. A number
  in place of a formula is what this task removes.
- **A cell with `p` is written as text.** Each paragraph is a line, joined with `\n`, and a cell with more than one
  line gets wrapped text in the `.xlsx`. Runs with their own bold, italic, underline, strikethrough, font, size or
  colour become ExcelJS rich text. In a CSV the cell is its plain text, quoted as today.
- **Opening rich text keeps the runs too.** `cellValueToUniver` (line 144) joins them into plain text today, so one
  save would undo what this task writes.
- **A boolean is written as a boolean** in the `.xlsx` and as `TRUE` or `FALSE` in a CSV.
- **In a CSV, only a date or a time is written as shown.** A cell whose number format is a date format is written
  through that format. Every other number is written raw, as today, so a price keeps all its digits.
- **The number format code is the `numfmt` package**, 3.2.6, MIT. It is already installed, because Univer uses it. It
  gets its own exact pin in `apps/sheets/package.json`. It has `format` and `isDateFormat`.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `csv.ts`, `univer.ts` and their tests
- `apps/sheets/package.json` and the lock file, for the one pin
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/xlsxScan.ts` and the warning. The layout of a sheet is 38.

## What to do

1. Write failing tests first, with cells in Univer's own forms: `si` without `f`, `p` with two paragraphs, `p` with a
   bold run, `t: 3`, and a date format in a CSV.
2. Expand the shared formulas in the engine's `snapshot`. Test a relative reference, an absolute one, a fill to the
   right, and a first cell that is missing.
3. Write `p`, `t` and the CSV dates in the two writers. Read rich text back in `cellValueToUniver`.
4. Walk it once in a browser: fill a formula down five rows, type a two-line cell and a cell with one bold word, save,
   reload and compare.
5. Add the three cell forms to `corpus/wiki/sheets-app.md` in a few lines.

## Acceptance

- After a fill from D1 to D5 and a save, all five cells hold formulas, `B1*C1` to `B5*C5`.
- A two-line cell and a cell with one bold word are in the saved file, and look the same after a reload.
- A CSV with 2026-12-03 and 10:30 typed into it holds those two texts. A price of 1234.5 shown as 1,234.50 is written
  as `1234.5`.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-23, in the commit whose subject ends in (brief 36). `engine/sharedFormulas.ts` gives every filled cell its
own formula before a snapshot leaves the engine, and an `si` without a first cell stops the save with a message that
names the cell. `engine/cellText.ts` reads and makes Univer's document form, for both writers and both readers.

Three things the text above doesn't say:

- Text with a line break also **opens** as a document, from an `.xlsx` and a `.csv`. As a plain value it lost the break
  at the next edit of the cell, and a CSV's two lines were shown as one.
- Rows whose text wraps or has lines are fitted when their sheet is first shown. ExcelJS writes no height for them, and
  the second line was hidden after a reload. It counts as no edit.
- The text of a cell with a link is read like any other value, so rich text there is no longer `[object Object]`.

The new tests failed against the old code, and each rule was broken once and caught. Walked in headless Chromium: a fill
over D1 to D5 and E1 to E5, two lines, a bold word, pasted web text, a workbook with every kind of cell and a CSV, each
saved and opened again. The saved files were read cell by cell with openpyxl. What is still lost is listed in
[sheets-app.md](../../wiki/sheets-app.md).

**Checks run:** `npm run check:fast` and the tests of `apps/sheets`; `npm run check`, exit 0, on the tree with briefs 36
and 38.
**Checks skipped:** a walk in the OS; LibreOffice and Excel, which weren't at hand.
**Owner steps:** the apps' release.
