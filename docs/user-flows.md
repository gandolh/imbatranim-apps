# User flows

Three flows the apps exist for, in the words on the screen. They were read from the code at `07be3ad` (2026-12-22) and
drawn with `/statechart`: TLC walked every order of steps in each. The parts behind the screen are in the
[architecture page](../corpus/wiki/architecture.md).

## Open a document, change it, save it

```mermaid
stateDiagram-v2
  s0: Nothing open
  s1: Loading document…
  s2: The document, Save is off
  s3: An empty page, and the reason in the bar
  s4: Your changes, Save is on
  s5: The window is closed
  s6: Do you want to save changes?
  s7: Saving, the Save button turns
  s8: The file changed on disk since you opened it
  s9: Your changes, and why they weren't saved
  [*] --> s0
  s0 --> s1: you press Open a document and pick one
  s1 --> s2: it opens
  s1 --> s3: it is gone, or can't be read
  s2 --> s4: you type
  s2 --> s5: you close the window
  s3 --> s5: you close the window
  s4 --> s6: you close the window
  s4 --> s7: you press Save
  s6 --> s4: you press Cancel
  s6 --> s5: you press Save, and it is saved or you press Don't Save
  s7 --> s2: it is saved
  s7 --> s4: it is saved, but you typed on
  s7 --> s8: it was saved elsewhere since you opened it
  s7 --> s9: it can't be saved
  s8 --> s2: you press Overwrite
  s8 --> s4: you press Cancel
  s8 --> s1: you press Reload from disk, and your changes go
  s9 --> s7: you press Save
```

This is Docs. Sheets, Slides, PDF and CAD ask the same two questions, and Overwrite, Reload from disk and Cancel do
the same there. A save never replaces a newer file without asking. Cancel writes nothing and keeps your changes, and
so does a save that fails, for example with no network. If you were closing the window, it then stays open.

Left out: a file that isn't a `.docx`, which Docs refuses with a button to open another, the same three answers while the
window is closing, closing after a save that failed, find and zoom. Slides and CAD don't open a file again that the window was started
with ([task 29](../corpus/briefs/todo/29-slides-and-cad-open-the-first-file-again.md)).

## Add a task, give it a date, move it to another list

```mermaid
stateDiagram-v2
  direction LR
  state "At the same time" as all {
    state "This window" as r0 {
      s0: Your tasks, nothing typed
      s1: A new task in the line at the foot
      s2: It shows at once, being saved
      s3: The task is in the list
      s4: Could not add that task, and its words are gone
      s5: Its date and time, and Set
      s6: Move to: No list, Work
      s7: Could not save that change, the list is back as it was
      [*] --> s0
      s0 --> s1: you type a task
      s1 --> s0: you press Escape
      s1 --> s2: you press Enter
      s2 --> s3: it is saved
      s2 --> s4: no network, or its list was deleted in the other window [a new task]
      s3 --> s5: you press Add a due date
      s3 --> s6: you press Move to a list
      s4 --> s1: you type it again
      s5 --> s3: you press Cancel
      s5 --> s2: you press Set
      s6 --> s3: you press Cancel
      s6 --> s2: you pick a list
      s2 --> s7: no network, or the task was deleted in the other window [a change]
      s7 --> s5: you press Add a due date
      s7 --> s6: you press Move to a list
    }
    --
    state "The other window" as r1 {
      s8: Shows the same
      s9: Doesn't show your change yet
      [*] --> s8
      s8 --> s9: it is saved [when It shows at once, being saved]
      s9 --> s8: within a minute
    }
  }
```

The other window is the same desktop in another browser tab or on another device. Two Todo windows in one tab share
their tasks. If the other window changed something else in the meantime, yours is made again on top of that, and nobody
is asked. If both rename the same task, the later name stays. That no task is lost or doubled on the way is what the
[verify-data-store skill](../.claude/skills/verify-data-store/SKILL.md) checks.

A task that couldn't be added leaves the list, and its words are gone from the line too
([task 34](../corpus/briefs/todo/34-a-task-that-couldnt-be-added-keeps-its-words.md)).

Left out: a date typed with a new task, ticking, starring, renaming, reordering and deleting, which are saved in the
same way, Select for several tasks at once, and the reminder when a task is due.

## Open a drawing (DWG)

```mermaid
stateDiagram-v2
  s0: Opening drawing…
  s1: What was open before, and the reason in a red strip
  s2: Starting the DWG converter…
  s3: Converting…
  s4: The drawing, Converted from DWG
  s5: The drawing with your changes
  s6: Save drawing as DXF
  s7: A .dxf in the same folder, the .dwg unchanged
  [*] --> s0
  s0 --> s1: the file is gone, or can't be read
  s0 --> s2: the first DWG in this window
  s1 --> s0: you open another drawing
  s2 --> s1: it doesn't start
  s2 --> s3: it starts
  s3 --> s1: not a DWG, over 50 MB or 60 seconds, unreadable, or the server is busy or gone
  s3 --> s4: it is converted
  s4 --> s5: you draw
  s5 --> s6: you press Save
  s0 --> s3: the converter is on already
  s6 --> s5: you press Cancel
  s6 --> s7: you save it
```

A DWG is converted to DXF by the suite's own server, which only CAD starts, on the first DWG. The line under the
drawing says which AutoCAD version it came from. CAD can't write DWG, so Save asks where the `.dxf` goes and offers the
same folder. After that it is an ordinary DXF drawing. A `.dxf` opens without the server.

Left out: a desktop that can't start the server at all, closing with unsaved changes (the first chart), and the entities
CAD shows but can't edit. After "Try … again in a moment" the same file can't be opened again in that window: nothing
happens, for the reason in [task 29](../corpus/briefs/todo/29-slides-and-cad-open-the-first-file-again.md).
