---
title: Sheets may open text bold that a file marks as not bold
created: 2026-12-29
status: open
tags: [sheets]
---

# Sheets may open text bold that a file marks as not bold

Found on 2026-12-29 while task 67 was written. Read in ExcelJS's code, not tried with a file.

A file can switch bold off with `<b val="0"/>`, and italic and strike the same way. ExcelJS reads the tag as "on"
whatever its value says (`boolean-xform.js`, `parseOpen`). Such text would open bold in Sheets and be saved bold.

## What to do then

Make a file with `<b val="0"/>`, `<i val="0"/>` and `<strike val="0"/>` in its styles and in a shared string, and open
it. If the text shows bold, the repair is the one task 67 uses for underlines: turn those tags into what ExcelJS reads
right before it reads the file, in the styles, the shared strings and the sheets. It makes text look as the file says,
so no drawing is needed, but the first step is to see the fault.
