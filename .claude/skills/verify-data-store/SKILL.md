---
name: verify-data-store
description: Model-checks the store that keeps Todo's and Bookmarks' data in files, so that no task is lost, doubled or changed back when two windows write or a save stops halfway. Use before and after a change to createDataStore, todoFiles.ts, todoOps.ts, bookmarkFiles.ts or bookmarkOps.ts, and when check-models.mjs says verify-data-store failed.
---

# Verify the data store

One small TLA+ model of the code, checked by TLC in every order the steps can happen, and a replay of each broken path
on the real store. The model has two windows over one folder. A window is the desktop open in one browser tab: all Todo
windows in a tab share one store.

| Rule in `DataStore.tla` | The harm when it breaks |
|---|---|
| `InAFile`: at any moment a task is in at least one file | The task is gone |
| `OnceEach`: once both windows have read again, each task is there exactly once | You see it twice, and each copy lives on |
| `NotUndone`: a saved change is not undone by a window that hadn't seen it | A tick is gone, a deleted task is back |
| `ToldAndShown`: a change that couldn't be saved is told, and the window then shows what it read last | You think it was saved |

Bookmarks has no model of its own. It keeps one file, so each change is one write, and of all this only the retry in
`change` and the ids concern it.

## What it found

Every rule holds for today's code (the `today` configs), with two windows, a tab that is closed in the middle of its
work and a connection that drops once. The code of 2026-12-22 broke the first three:

- **A window that hadn't read again changed another task** (`only-one-write`). A new row got the highest id plus one. So
  a task added after the last one was deleted had the deleted one's id, and a window that still showed the old task
  deleted or ticked the new one. In Bookmarks it was a folder with everything in it. Fixed by
  [task 32](../../../corpus/briefs/done/32-an-id-is-never-used-twice.md): an id is random, and a task's is drawn once
  per change.
- **A move was two writes, and between them the task was in two files** (`only-ids`). What another window did there, or
  a connection that dropped there, could lose the task, make two of it, bring it back after a delete or undo a tick.
  Fixed by [task 33](../../../corpus/briefs/done/33-moving-a-task-is-one-write.md): a task stays in its file and says
  which list it is on.

Neither fix does without the other. `only-same-id` is one that was not taken: with a move of two writes, `oneEach` takes
two copies with one id for one task, whatever their text, and keeps the later one. A tick is still undone. One more part
of today's code has a config without it, the reload after a failure (`not-put-back`).

`today-leftover` starts from a task that an earlier version left in two files.

## Run it

```sh
node vendor/house-style/bin/check-models.mjs run verify-data-store
npx vitest run Store.replay
```

The first needs Java 11 or later and takes about two minutes. The second runs
`accessories/apps/todo/src/store/todoStore.replay.test.ts` and
`accessories/apps/bookmarks/src/store/bookmarkStore.replay.test.ts`: two real stores over the tests' stand-in for the
desktop's files. A path that still breaks a rule is an `it.fails` test there; when it turns red, the bug is gone.

## When you change the code

1. Change the model in the same way. The comment over each action names its function. One action is the code between two
   `await`s, which is one answer of the desktop's file service.
2. Run both commands. Read a broken rule's path with `/statechart`, then find each of its steps in the code. If a step
   can't happen there, the model is wrong. If every step can, it is a bug, and a replay shows it.
3. `node vendor/house-style/bin/check-models.mjs sync verify-data-store` records the files' contents, once every run
   gives its recorded result. Run it only after steps 1 and 2.

A change to `useDataStore`, `action`, `inFolder` or `dataOf` in `dataStore.ts` needs only step 3, and so does one to a
length limit, `reorderTodos`, `clearCompleted` or `renameList`. If Bookmarks gets a second file, it needs a model of its
own.

## When a finding is fixed

A finding gets a constant in the model: `FALSE` is the code with the bug, `TRUE` the code with the fix.

1. Remove `.fails` from its replays.
2. Set the constant to `TRUE` in every `today` config, because each of them describes the code as it is. In `model.json`
   the configs of the fixed rules become `holds`.
3. Keep one config with the old value that still breaks the rule. A config that now says the same as another one can go.
4. Move the constant in the model's comment to the ones the code has today.
5. Move the finding's line above to the past tense, repoint its link to `done/`, and `sync`.

## What it covers, and what it doesn't

- Two windows, one task at the start and one list, or two lists. Each window makes one or two changes, reads at any time,
  and in some configs a tab is closed or the network fails once, before the write arrived or after.
- The desktop's side is taken as its code has it (imbatranimOS, `app-data.service.ts`): one write or removal at a time
  per folder, refused when the file is not what the window read.
- **Two tasks with the same text made in the same second** count as one for `oneEach`. The model tells them apart.
- Left out: the order of the tasks and reordering, the due date and the star (a tick stands for them), making and
  renaming lists, a file that isn't valid JSON, a network failure during a repair, and a second one after it.
- Not covered: the REST client, which keeps its own files, and Git GUI's recent repositories, which have no ids.
