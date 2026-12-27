# Task 56: Sheets keeps a workbook's author and title

**Depends on:** 55, which changes the same file.

**Builder:** Sonnet: a few facts read and written in one place.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A workbook says who made it, what it is called and when it was made. One save in Sheets replaces the author with
"Unknown" and the day it was made with today, and drops the rest. No warning comes.

`serialize` in `apps/sheets/src/engine/xlsxMapping.ts:381-383` makes a new workbook and sets none of these. ExcelJS
reads and writes them all. Shown by a script on 2026-12-27 with a file that openpyxl wrote: author, title, subject,
keywords, comment, category and the day it was made are gone after `parse` and `serialize`, and all are there when
ExcelJS alone opens and saves the file.

## Decisions

All settled. None is open.

- **Kept: author, title, subject, keywords, comment, category, status, language, company, manager and the time it was
  made.**
- **They sit in the workbook's `custom` field,** as `about`, because the reader and the writer run in a worker and the
  snapshot is all that goes between them. Univer hands that field back from `save()` (tried on 2026-12-27).
- **"Last changed by" stays "Unknown" as today.** Sheets doesn't know who changed it, and the name in the file would
  be of somebody else.
- **The time of the change is the save's,** as today.
- **A workbook that names no author gets the same author as today.**
- **A save never writes less than today,** and a time that can't be read is left out.

## Files you OWN

- `apps/sheets/src/engine/xlsxMapping.ts`, `apps/sheets/src/engine/xlsxMapping.test.ts`
- `corpus/wiki/sheets-save.md` (the table of `custom` fields)

## Files you must NOT touch

- `apps/sheets/src/engine/csv.ts`, `apps/sheets/src/engine/xlsxScan.ts`

## What to do

1. Make a file with openpyxl that has all of them, and a test that fails today.
2. Read them in `parse`, write them in `serialize`.

## Acceptance

- openpyxl reads the same eleven facts before and after a save, straight and through Univer.
- An invented workbook that names none of them, saved by the code from before and by this one, is byte for byte the
  same in every part but the one with the time.
- `npm run check` exits 0.
