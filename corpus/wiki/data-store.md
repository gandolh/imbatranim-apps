---
summary: How Todo and Bookmarks keep their data in files (packages/shared/src/dataStore.ts), and the checked model that says no task is lost, doubled or changed back when two windows write. A task stays in the file it was added to and says which list it is on, so a move is one write; ids are random. Read before changing the store.
updated: 2026-12-22
---

# The data store

`packages/shared/src/dataStore.ts` keeps an app's rows in JSON files in the app's own folder, through the desktop's
`system.data`. Todo has a file for the tasks on no list and one for each list. Bookmarks has one file.

- **A change shows at once and is saved after it.** The changes of one window are made one after the other. All of an
  app's windows in one browser tab share the store.
- **Every write names the version it read.** When another tab or device has written since, the desktop refuses the
  write, and the store reads again and makes the same change on what it finds, at most three times.
- **A change that can't be saved is told,** and the window goes back to what the files hold.
- **Todo reads again every minute,** also with its window closed. Bookmarks reads when its window opens.
- **A new row's id is a random whole number** from 1 to 2^52 (`packages/shared/src/newId.ts`), so no row gets the id of
  a deleted one. A task's is drawn once per change, before the store tries it: a second attempt finds the task the
  first one wrote and adds none. The small ids from before stay. Only `oneEach` still counts on from the highest id,
  so that two windows give a doubled id the same new number.
- **A task stays in the file it was added to.** When it is on another list than the file's own, it has a `listId`: a
  list's number, or `null` for no list. So a move writes one file, and so does every other change to one task. A task
  without the field is on its file's list, as in every file from before 2026-12-22.
- **A deleted list keeps its file while a task is in it,** with `deleted: true`. Its tasks are shown under no list, and
  their `listId` stays as it is, so nothing else is written.
- **`load` repairs a folder from before:** of a task that a stopped move left in two files it keeps the copy that was
  changed last and takes the other one out. When another window writes in between, it reads again, at most three times.
- **A tab with a version from before 2026-12-22** doesn't know the two fields, and drops them from a file it writes. It
  shows a moved task in its old list and a deleted list again, until the tab is loaded again.

## What the model says

The [verify-data-store skill](../../.claude/skills/verify-data-store/SKILL.md) holds a TLA+ model of this, and
`check-models.mjs` fails the gate when a file it covers changes without it. Every broken path was done again on the
real store, in `todoStore.replay.test.ts` and `bookmarkStore.replay.test.ts`.

- All four rules hold: a task is always in a file, it is there once, a saved change isn't undone by a window that hadn't
  seen it, and a change that can't be saved is told. That is with two windows, a closed tab and one dropped connection.
- Until [task 32](../briefs/done/32-an-id-is-never-used-twice.md) an id was the highest one plus one and came back after
  a delete, and a window that hadn't read since deleted or ticked the wrong row.
- Until [task 33](../briefs/done/33-moving-a-task-is-one-write.md) a move was two writes. What another window did between
  them could lose the task, double it, bring it back or undo a tick.
- Neither fix does without the other.
