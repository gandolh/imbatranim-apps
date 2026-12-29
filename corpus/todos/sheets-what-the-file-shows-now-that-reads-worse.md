---
title: Sheets, what the file's own looks show now that reads worse
created: 2026-12-27
status: promoted
tags: [sheets]
---

# Sheets, what the file's own looks show now that reads worse

Promoted on 2026-12-29 to [task 67](../briefs/done/67-sheets-reads-no-underline-and-no-gridlines.md) (no underline, no
gridlines), [task 68](../briefs/done/68-turned-and-upright-text-is-readable-in-sheets.md) (turned text that wraps)
and [task 69](../briefs/done/69-an-open-coloured-tab-is-dark-in-dark.md) (the open coloured tab in the dark theme).
The owner approved both drawings on 2026-12-30, and said no to the half of task 68 about upright text: point 3 below
stays as it is, because the word on its side reads better than its letters a few to a line.

Seen by the builder of tasks 55 to 59, in the walk and by reading. None of it was changed. Since tasks 58 and 59 the
window shows a tab's colour and rotated text as the file has them, and three of these points come from that.

1. **Rotated text that also wraps spills over its neighbours** and is cut at the cell's left edge. Before task 59 such a
   cell opened upright and could be read, so it reads worse now. The file keeps the angle either way.
2. **In the dark theme the open tab of a coloured tab has a white background.** The other tabs look right.
3. **Text that stands upright letter by letter** is drawn as a whole word turned by 90 degrees. The file keeps it.
4. **`<u val="none"/>` opens as underlined** (`fontToStyle` in `apps/sheets/src/engine/xlsxMapping.ts`), as before task
   59.
5. **A file that writes `showGridLines="false"` opens with gridlines.** ExcelJS takes only `"0"`. Read in its code, not
   tried.

Points 1 to 3 are how the grid draws, so a repair changes what a person sees: it is drawn first.
