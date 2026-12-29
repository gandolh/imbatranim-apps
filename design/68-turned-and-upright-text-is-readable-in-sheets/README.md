# Task 68: turned text that wraps can be read in Sheets

The drawing for task 68, approved by the owner on 2026-12-30 with one choice, below. This folder is the record of what
was approved. Nobody edits it later.

The owner said yes to turned text that wraps and no to upright text ("today reads better"): text whose letters stand
one under the other stays as it is.

There are two sets of pictures: the sheet that the brief describes, with row 1 at 110 px, and a second one with row 1
at 40 px, at 60 px and without a height, because the fault hardly shows at 110 px. In the proposed pictures "TOTAL" in
columns E and F is level too. That half was shown and not approved, so only columns B to D of those pictures count.
`sketch.patch` has both halves, and the upright half is not built.

| File | What it shows |
| --- | --- |
| `today-low-row-light.webp` | Row 1 at 40 px as it was: the turned and wrapped headers lose 9 of 25, 10 of 26 and 5 letters at the cell's edge |
| `proposed-low-row-light.webp` | The same as approved: level and wrapped, and nothing leaves its cell. The row cuts the top of the first of three lines |
| `today-low-row-dark.webp` | The low row as it was, dark |
| `proposed-low-row-dark.webp` | The low row as approved, dark |
| `today-low-row-empty-neighbours-light.webp` | Beside empty cells, as it was: the turned texts run over each other |
| `proposed-low-row-empty-neighbours-light.webp` | Beside empty cells, as approved |
| `today-row-60-light.webp` | Row 1 at 60 px as it was |
| `proposed-row-60-light.webp` | Row 1 at 60 px as approved: the cleanest case |
| `today-fitted-row-light.webp` | A row without a height of its own as it was: 87 px, and nothing is lost |
| `proposed-fitted-row-light.webp` | The same as approved: the row opens at 50 px |
| `today-900-light.webp` | The sheet of the brief, row 1 at 110 px, as it was: the turned headers read well here |
| `proposed-900-light.webp` | The same sheet as drawn. Only columns B to D of it were approved |
| `today-900-dark.webp` | The same as it was, dark |
| `proposed-900-dark.webp` | The same as drawn, dark. Only columns B to D were approved |
| `today-390-light.webp` | A phone as it was |
| `proposed-390-light.webp` | A phone as drawn. Only columns B to D were approved |
| `sketch.patch` | The sketch the proposed pictures were taken from |

## What is new

A header that is turned and also wrapped opens level and wrapped inside its cell. The file keeps its turn, and a save
writes it back. In a low row the turned headers used to lose up to 10 of 26 letters, and beside empty cells they ran
over each other. Now nothing leaves its cell.

## What stays as it is

Turned text without a wrap ("Notes"), and upright text ("TOTAL"), which still lies whole on its side. What it costs,
shown and accepted: the turn of a wrapped header no longer shows in Sheets, also in a tall row where it read well
before, and a row without a height of its own opens lower, at 50 px instead of 87.
