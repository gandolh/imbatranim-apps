---
title: Sheets, a pasted turned cell may be saved with the column's angle
created: 2026-12-30
status: open
tags: [sheets]
---

# Sheets, a pasted turned cell may be saved with the column's angle

Noticed by the builder of task 68 (turned text that wraps), by reading. Not tried.

Since task 68 a cell whose text is turned and wraps opens level, and its style keeps the file's angle in `own.turn`
for the save. `onLine` in `apps/sheets/src/engine/cellLook.ts:185` decides what goes back into the file.

When such a cell is pasted into a column whose whole style has an angle and no wrap, the save would write the column's
angle for it. Before task 68 the pasted cell's own angle won.

## What to do then

Build a file with a turned, wrapped cell and a column styled with another angle, paste the cell into that column, save
and read the angle back with openpyxl. If the column's angle is written, file a brief: the cell's kept turn wins.
