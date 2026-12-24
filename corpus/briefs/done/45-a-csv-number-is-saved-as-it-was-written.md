# Task 45: A CSV number is saved as it was written

**Depends on:** none.

**Builder:** Sonnet: one mark on a cell and one line in the writer, with tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Saving a CSV rewrites numbers that nobody touched. A phone number written `+40712000000` comes back without its plus,
a price of `1.50` as `1.5`, and `1e5` as `100000`. One edited cell is enough to change every such line of the file.

`coerce` in `apps/sheets/src/engine/csv.ts:58-69` turns a field into a number when `NUMERIC` (line 56) takes it, and
the characters are gone from then on. `univerToCsv` (lines 119-147) writes the number. A leading zero is the one case
that is spared: `007` stays text (line 63). Shown by a script on 2026-12-24.

## Decisions

All settled. None is open.

- **The number stays a number, and the cell remembers its characters** in its `custom` field when they aren't what the
  number prints as. Most cells get nothing.
- **The writer puts those characters back while the cell still holds the same number.** After a change it writes the
  new number as today. Checked by script: `custom` stays with the cell when a row is inserted, and goes when the cell
  is cleared.
- **Not as text, though the todo hinted at it.** Text would keep the plus, but `SUM` skips text (shown by script: it
  gives 0), so a column of changes such as `+3.5` would lose its total. This way nothing looks or counts differently
  in the window.
- **Dates, times and formulas are written as today.** A cell that got a date format is written through that format.
- **Stored data stays as it is:** only the save changes, and it writes more of the file's own characters than it does
  now. Quotes, line ends and empty lines are written as today.

## Files you OWN

- `apps/sheets/src/engine/csv.ts`, `apps/sheets/src/engine/csv.test.ts`
- `corpus/wiki/sheets-app.md`

## Files you must NOT touch

- `apps/sheets/src/engine/xlsxMapping.ts`: a CSV can't be saved as an .xlsx from here, so the mark never gets there.

## What to do

1. Write the failing test: `+5,+40712000000,1.50,1e5,1e+5,-5,007` in and out again.
2. Set the mark in `csvToUniver` and read it in `shownText`.
3. Fix the line about `+5` in `corpus/wiki/sheets-app.md`.

## Acceptance

- The line of step 1 comes back as it was. With the third field changed to 2, only that field differs.
- `=SUM()` over `+5` and `1.50` is 6.5 in the window.
- Every test that `apps/sheets/src/engine/csv.test.ts` has today passes unchanged.
- In a browser: open an invented CSV of 20 lines with such numbers, change one word, save. `diff` of the two files,
  with the line ends made equal, shows that one line.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 45), in `engine/csv.ts`. A number whose characters aren't what
it prints as keeps them in `custom: { written: "+5" }`, and the save writes those while the cell still holds that number.

- A cell whose formula comes to the same number is written as the result, not as the old characters.
- A long decimal such as `0.12345678901234567890` is kept whole too. The save cut it at 17 digits before.
- A person who types `5` over `+5` gets `+5` in the file: the number is the same.

**Tests.** Four failed first. 6 rules were broken once each and caught. The other 26 tests pass unchanged.

**In a browser,** an invented CSV of 20 lines, 19 of them with a phone number with a plus, a price with an end zero, a change
with a plus or minus, a number like `4e2` and a code with leading zeros. After one word was changed and saved, `diff` with the
line ends made equal shows that line. The code from before changes all 19. `=SUM()` over `+5` and `1.50` is 6.5, and a price
changed to 2 is written as `2`.

A field in quotes that needs none still loses them, as decided.

**Checks run:** `npm run check:fast` and the tests of `apps/sheets`. The full `npm run check` runs once for this run's
tasks, at its end; the last one's outcome has the result.
**Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release.
