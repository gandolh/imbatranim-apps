---
summary: How Todo and Bookmarks keep their data in files (packages/shared/src/dataStore.ts) and what the checked model of 2026-12-22 says about it. With one window changing, no task is lost, doubled or changed back. With two, a move made of two writes can lose a task; task 33 fixes it. An id is random since task 32, so no row gets a deleted one's. Read before changing the store.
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
- **A move between lists is two writes,** the receiving file first, so a stop between them leaves the task in two files
  and never in none. `load` repairs that: it keeps the copy that was changed last.

## What the model says

The [verify-data-store skill](../../.claude/skills/verify-data-store/SKILL.md) holds a TLA+ model of this, and
`check-models.mjs` fails the gate when a file it covers changes without it. Every broken path was done again on the
real store, in `todoStore.replay.test.ts` and `bookmarkStore.replay.test.ts`.

- With one window changing and the other reading, all four rules hold, as long as nothing fails.
- A failed save is always told, and the window then shows the files.
- An id is never used again. Until [task 32](../briefs/done/32-an-id-is-never-used-twice.md) it was the highest one plus
  one and came back after a delete, and a window that hadn't read since deleted or ticked the wrong row.
- What another window does between the two writes of a move can lose the task, double it, bring it back or undo a tick
  ([task 33](../briefs/todo/33-moving-a-task-is-one-write.md)).
- With both, every rule holds. With either one alone, not.
