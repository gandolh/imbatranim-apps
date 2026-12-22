# Task 33: moving a task is one write

**Depends on:** [task 32](32-an-id-is-never-used-twice.md). Without it a window that hasn't read again still reaches
another task (`DataStore.only-one-write.cfg`).

**Builder:** Opus: it changes how a moved task is stored.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 28. TLC found the paths, and a test does each of them on the real store.

## Context

A task you move to another list can disappear, come back after you deleted it, lose its tick, or be there twice. It
takes the desktop open in two places, in two tabs or on a laptop and a phone, or a connection that drops at the wrong
moment.

A move is two writes: the task goes into its new list's file, then out of the old one. Between the two it is in both
files, and a window that reads or writes there takes what it finds. Moving twenty tasks at once with Select makes
twenty such moments in a row. Todo reads every minute, also with its window closed.

| What happens | How |
|---|---|
| **The task is gone for good** (`today-lost`) | Window 2 reads between the two writes. Within the next minute it moves the task back. It sees the task in both files, so it takes the task out of the new list first, and the write that should put it back is refused |
| **The same, with one more task** (`today-second`) | The task was changed in the same second, or on a device whose clock is ahead. Window 2 then keeps the old copy, adds a task to the new list's file and drops the moved one from it |
| **A deleted task is back** (`today-delete`) | Window 2 deletes it from the old list between the two writes |
| **A tick, a date or a star is gone** (`today-tick`) | It was made before the move and arrives between the two writes. The repair keeps the copy with the later time |
| **The task is there twice**, with the old name and the new one (`today-rename`, `today-network`) | It is renamed in window 2 between the two writes. Or the connection drops there, you read "Could not save that change", and rename it in the same window |
| **A new task is there twice** (`today-added-twice`) | Window 2 read between the two writes, and then you add a task. The save also tidies up the old copy, that second write is refused, and the whole change is done again. Task 32 closes this one too |

## Decisions

All settled. None is open.

- **A task stays in the file it was written to, and says which list it is on.** A stored task gets `listId` when that
  isn't the file's own list: a list's number, or `null` for no list. A move then writes one file. In a file without
  the field nothing changes, so nothing has to be converted.
- **Each list keeps its file,** as the owner decided on 2026-11-06 (imbatranimOS task 75). One file for all tasks
  would hold the same rules, and was not chosen for that reason.
- **Deleting a list is one write as well:** `deleted: true` in its file. The file goes when no task is in it any more.
- **A task whose list isn't there is shown under no list.** Its stored `listId` stays as it is, so deleting a list
  touches no other file. Task 32 keeps the number from coming back.
- **`oneEach` stays,** for tasks that an earlier version left in two files. `load` now also writes back when it left a
  copy out, and when that write is refused it reads again, at most three times.
- **`writeFirst` goes.** No change needs an order any more.
- **Reordering and "Clear completed" can still write several files.** Each of these writes is complete in itself, and
  doing one again changes nothing.
- **An older version in a tab that is still open** doesn't know the two fields: it shows a moved task in its old list,
  a deleted list comes back there, and a change it makes in that file undoes the move. It ends when the tab is loaded
  again.

## Files you OWN

- `packages/shared/src/dataStore.ts`: `load`, and `writeFirst`
- `accessories/apps/todo/src/store/todoFiles.ts`, `todoOps.ts` (`todosIn`, `createTodo`, `deleteList`),
  `accessories/apps/todo/src/types.ts`
- `todoStore.test.ts`: "writes a task moved between lists into both files, the new one first" and "removes a deleted
  list's file and keeps its tasks, unfiled" describe the two writes. They describe the one write from now on.
- `todoStore.replay.test.ts`, `.claude/skills/verify-data-store/`

## Files you must NOT touch

- Any vendored folder, Bookmarks

## What to do

1. Remove `.fails` from the replays that are left, and see them fail.
2. Read and write the two fields. Keep the file a task is in with the task, so that `serialize` puts it back there.
3. Follow "When a finding is fixed" in the skill: `OneWrite` is `TRUE` from now on.

## Acceptance

- Every replay passes as a plain test, "a task gets a new name and a new list in one change" with them.
- A test counts the writes: a move is one, and so is deleting a list with tasks in it.
- A folder from today's version, with a task in two files, shows the task once and is repaired.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-22, in the commit whose subject ends in (brief 33). In the app a task carries `file`, the list whose file
it is in (`FiledTodo` in `types.ts`), and `serialize` puts it back there. In the file it gets a `listId` when that isn't
the file's own list, so a move writes one file, and the field goes when the task is moved back.

- **A deleted list keeps its name** beside `deleted: true` (`TodoState.deleted`), so a tab with the older version shows
  "Work" again and not "List 12". A list with no task in its file loses the file at once.
- **`todosIn` shows a task whose list isn't there under no list.** The task picker then says "No list" for it too.
- **A repair that is refused** reads again, three tries in all (`readRepaired`). Any other error goes on with what was
  read, as before.
- **The seven replays** failed before the change and pass now. One was added: the answer to a move gets lost, and the
  task is renamed after it.
- **The model:** `OneWrite` is `TRUE` and `NewFileFirst` `FALSE` in every `today` config, so it shows that no order is
  needed. The `fixed` configs are the code now and are named `today-…`. Eight that said no more than another one are gone,
  and `old-file-first` with the order it was about. 13 configs are left, and four of them break a rule on purpose. The
  code gives up a refused repair after the third try, and the model doesn't: no config gets that far.
- **Stored data:** a folder written by the code of 79c3fff opens as it was and is written back byte for byte, and one
  with a move that was stopped shows the task once and is repaired.

**Deviations:** `docs/user-flows.md` said that something can still go wrong when two windows change one task; that
sentence is changed. Todo's `App.test.tsx` test of task 32 now adds its task to a list, because only that still makes a
save of two writes.

**Checks run:** `npm run check` exit 0 (994 pass, 3 skipped) on the third run. The first two, on a busy machine, failed on
time limits in files this brief doesn't touch, the first also on four assertions in PDF's `chrome.test.tsx`, which has
passed in every run since. All 13 configs with the recorded result. **Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release. Tabs that are open then must be loaded again.
