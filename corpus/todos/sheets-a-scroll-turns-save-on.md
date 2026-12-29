---
title: Sheets, a scroll turns Save on
created: 2026-12-29
status: open
tags: [sheets]
---

# Sheets, a scroll turns Save on

Seen while the drawings of tasks 68 and 69 were made, with the code as it is today. Seen at the phone's size only,
with scripted input; not tried by a person.

- **After one scroll of the sheet and no edit, Save becomes active.** The likely cause is `isEdit` in
  `apps/sheets/src/engine/univer.ts`: it counts every command whose id begins with `sheet.command.`, and Univer's own
  `sheet.command.set-scroll-relative` is one. If so, the window also asks about unsaved changes on close after a mere
  scroll; that was not tried. A list of the commands that change no cell (scroll, selection, zoom) left out of the
  count would end it.
- **On a phone, opening a far tab seems to move the row of tabs back,** so the open tab ends up out of view. Seen
  with scripted taps only.
