# Task 32: an id is never used twice

**Depends on:** none.

**Builder:** Opus: it changes what a retry of a change does.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 28. TLC found the path and a test does it on the real store. Fix this one before
[task 33](../todo/33-moving-a-task-is-one-write.md).

## Context

You delete a bookmarks folder on your phone and make a new one there. The laptop still shows the old folder, because
Bookmarks reads its file only when its window opens. You delete it on the laptop too, and the new folder goes, with
every bookmark in it. Nothing is said.

A new row's id is the highest one plus one (`nextId` in `todoOps.ts` and `bookmarkOps.ts`), so the new folder gets the
id of the folder that was just deleted. The laptop's change meets a newer version of the file, reads again and does the
same change with the same id, which is another folder's by now.

The same happens to a bookmark, a task and a list. It isn't only deleting: a tick, a new name or a move lands on the
new task too. Todo reads every minute, so there it needs both changes within a minute.

The path (`DataStore.today-old-id.cfg`): window 1 deletes the task with the highest id. Window 1 adds a task, and it
gets the same id. Window 2, which has not read since, deletes the old one. Its write is refused, it reads, and it
deletes the new one.

## Decisions

All settled. None is open.

- **A new id is a random whole number from 1 to 2^52,** from `crypto.getRandomValues`, in one function in
  `packages/shared/src/`. That fits the list files' names (`LIST_FILE` takes 16 digits), and an old window that still
  adds one to the highest id stays inside what a number can hold.
- **The ids that are there stay.** Nothing is rewritten.
- **A task's id is drawn once per change,** before `store.change`, and `createTodo` gets it from its caller. When the
  state already holds a task with that id, `createTodo` changes nothing and returns it. So a second attempt doesn't
  add a task the first one had already written.
- **`createList`, `createGroup`, `createLink` and `importTree` may draw their own.** Each of them is one write, so a
  second attempt starts from nothing.
- **`oneEach` keeps numbering a second task from the highest id.** Two windows then give it the same number.

## Files you OWN

- `packages/shared/src/newId.ts` and its test
- `accessories/apps/todo/src/store/todoOps.ts`, `accessories/apps/todo/src/queries/todosQueries.ts`,
  `accessories/apps/todo/src/types.ts`
- `accessories/apps/bookmarks/src/store/bookmarkOps.ts`
- `todoStore.test.ts`: "numbers a new task after every other, in the list it was added to" expects id 5. It keeps the
  position and the list, and expects the id it was given.
- `todoStore.replay.test.ts` and `bookmarkStore.replay.test.ts`
- `.claude/skills/verify-data-store/`

## Files you must NOT touch

- `packages/shared/src/dataStore.ts`, any vendored folder

## What to do

1. Write `newId`, and use it in place of `nextId`.
2. In the replays, let `add` pass one id per change. Remove `.fails` from the three tests under "deletes a task that
   the other one has already deleted" and "deletes what the other one has already deleted", and from "can add a task".
3. Follow "When a finding is fixed" in the skill: `OwnIds` is `TRUE` from now on.

## Acceptance

- The four replays pass as plain tests.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-22, in the commit whose subject ends in (brief 32). `newId` in `packages/shared/src/newId.ts` gives every
new task, list, bookmark and folder a random id from 1 to 2^52. `useChange` draws one id per change, before the store
tries it, and `createTodo(state, id, input)` returns the task that has this id already.

- `createTodo` looks for the task before it looks for the list. So a second attempt is "saved" also when the list went
  in between; the model does it in the same order.
- The four replays passed after they had failed without the fix. A test on the real screen adds one task through a save
  that is refused halfway, and fails when the id is drawn per attempt.
- The model: `OwnIds` is `TRUE` in the `today` configs, and in the three that are today's code with one thing changed.
  `today-old-id` and `today-added-twice` hold now. `only-one-write` keeps the old ids and still breaks `InAFile`.
- A folder and a bookmarks file written by the code of 79c3fff open as they were, and nothing in them is rewritten.

**Deviations:** the test for one id per change is in Todo's `App.test.tsx`, which this brief doesn't list, because the id
is drawn in the hook. `types.ts` didn't need a change.

**Checks run:** `check:fast`, the tests of Todo, Bookmarks and `packages/shared` (255 pass, 7 expected to fail until
task 33), and all 22 configs with the recorded result. **Checks skipped:** `npm run check`, which ran after task 33.
**Owner steps:** the apps' release.
