---
title: Sheets may misread a "true" written as a word in two more places
created: 2026-12-29
status: open
tags: [sheets]
---

# Sheets may misread a "true" written as a word in two more places

Seen while brief 67 was built, in the code of the library that reads the file (ExcelJS), and not tried with a file.
Brief 67 mended the same kind of fault for the underline and for a sheet's view; these two are of that kind and
were outside it.

- **A group's summary may move to the other side.** `outline-properties-xform.js` reads `summaryBelow` and
  `summaryRight` with `Number(...)`, so the word `"true"` reads as false. `readMarks` in
  `apps/sheets/src/engine/sheetLayout.ts` would then save the group that way.
- **Dates of a 1904 workbook may open about four years off.** `workbook-properties-xform.js` reads `date1904` the
  same way, so `date1904="true"` reads as false. Nothing in the Sheets source or the wiki mentions `date1904`.

To find out first, for each: whether any program writes the word there (LibreOffice writes words for a sheet's view;
Excel writes digits), with one file made by that program. If one does, the place for the rewrite is beside
`viewInDigits` in `apps/sheets/src/engine/xlsxScan.ts`.

The bold case of the same kind has its own card:
[Sheets may open text bold that a file marks as not bold](sheets-may-open-text-bold-that-a-file-marks-as-not-bold.md).
