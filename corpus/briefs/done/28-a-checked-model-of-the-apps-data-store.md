# Task 28: a checked model of the apps' data store, and charts of the main flows

**Depends on:** my-personal-skills task 79 (house-style 1.11.0 and plugin 0.98.0).

**Builder:** Opus: it reads code where the order of steps matters, writes a model of it and judges what a broken rule
costs.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by my-personal-skills after reading this repo's code (its wiki page `state-machines-2026-12-22.md`).
Nothing was run here.

## Context

Todo and Bookmarks keep their data as files in the desktop's folder for the app: one file per list. A task moved from
one list to another is two writes, and two windows can write at the same time. The store checks each file's version,
reads again after a conflict and repairs what it finds twice.

The tests run this code in one order. A model runs it in every order: `create-formal-verification-skill` describes the
steps in TLA+, a small language for this, and its checker, TLC, tries each order and prints the shortest path that
breaks a rule. `statechart` draws a user flow as a checked Mermaid chart. Both come with the personal-skills plugin.
The rules for using them are one page, the house-style skill's `references/state-machines.md`. Read it first.

## Decisions

All settled. None is open.

- **One model for the store, with the todo files as its data.** Bookmarks gets a second model only if its files follow
  another rule.
- **One skill per subsystem:** `verify-data-store`, in `.claude/skills/`.
- **"Suspected" means read, not run.** It is a bug once TLC finds the path and a test replays it on the real code. One
  that doesn't happen is written down too, with the reason.
- **A rule that holds is a result.** The model stays, with a second config that breaks the rule, so that a later
  change to the code is checked against it.
- **No product code changes.** Each bug gets its own brief with the path, the harm and a fix the model has already
  passed. Its replay is a test that is expected to fail, so `npm run check` stays green until the fix is in.
- **TLC stays out of `npm run check`,** because it needs Java. `check-models.mjs` goes in: it fails when code changes
  under a model.

## `verify-data-store`: the data store

**What can happen at the same time.** Two windows of one app. A window closed, or a network lost, between the two
writes of a move. A rename in one window while the other moves the same task. A list deleted while a task is added to
it.

**The rules it must keep**

1. At any moment a task is in at least one file.
2. Once both windows have read again, each task is there exactly once.
3. A change made in one window is not undone by another window that hadn't seen it.
4. A change that couldn't be saved is told, and the window then shows what is stored.

**Read first**

- `packages/shared/src/dataStore.ts`: `createDataStore` (`inTurn`, `load`, `save`, `change`, the three attempts)
- `accessories/apps/todo/src/store/todoFiles.ts`: `load`, `oneEach`, `writeFirst`; `todoOps.ts`: `updateTodo`,
  `deleteList`
- `accessories/apps/bookmarks/src/store/bookmarkFiles.ts`: the same for bookmarks

**Suspected**

1. `oneEach` takes two tasks with one id for the same task only when their text and `createdAt` are the same. If one
   window writes a moved task to its new list while the other renames it in the old one, the two copies differ in
   text, so the repair gives one of them a new id and keeps both.
2. A change of text and list in one step, stopped between its two writes, would do the same.

The rest reads well: one change at a time in a window, a version on every write, the receiving file written first.

**Where a replay gets in.** `packages/shared/src/dataStore.test.ts` and
`accessories/apps/todo/src/store/todoStore.test.ts` have a stand-in for the desktop's files. Two stores over one
stand-in are two windows.

## The user flows

`docs/user-flows.md`, one chart for each, 20 arrows or fewer, in the words on the screen. Under each chart: what it
leaves out, and the commit it was read from.

| Flow | Chart these too |
|---|---|
| Open a document, change it, save it | Changed on disk: overwrite, reload or cancel |
| Add a task, give it a date, move it to another list | A second window, a save that fails |
| Open a drawing (DWG) | A file that can't be read |

## Files you OWN

- `.claude/skills/verify-data-store/`
- The replay: `accessories/apps/todo/src/store/todoStore.replay.test.ts`
- `docs/user-flows.md`, and its row in `docs/README.md`
- `vendor/house-style/` (the sync writes it) and `check:conventions` in `package.json`
- `corpus/`

## Files you must NOT touch

- Product code, and the tests that are there already
- `vendor/imbatranim-ui/`: `saveOverRead.ts` is read for the first chart, never changed

## What to do

1. `npm run house-style:sync -- house-style-v1.11.0`, then `npm run check:conventions`. A new finding sits on a line
   with an apostrophe in its text and was always there: fix it in a commit of its own, the one change to product code
   this brief allows. If the tag doesn't exist, stop and tell the owner.
2. Read the files above, then write the skill by `create-formal-verification-skill`. Each step of the model has the
   name of its function. `<Model>.today.cfg` is the code as it is.
3. Write `model.json`: the files the model covers, and for each config `holds` or the rule it breaks. For a rule that
   holds today, add a config that breaks it. `node vendor/house-style/bin/check-models.mjs run` tells whether TLC
   agrees.
4. Replay each path on the real code, in the file named above.
5. For each bug: put the fix in the model, run it again, and file a brief in `corpus/briefs/todo/`.
6. `node vendor/house-style/bin/check-models.mjs sync <skill>`, then add
   `&& node vendor/house-style/bin/check-models.mjs` to the end of `check:conventions`.
7. Draw the flows by the `statechart` skill's `SKILL.md`.
8. In the wiki: a line in `status.md`, and in the page that describes this code what the model says about it.

## Acceptance

- `npm run check` passes.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config, and at least one
  config breaks a rule.
- Every suspicion above has an answer: a replay and a brief, or the reason it can't happen.
- With one line changed in a covered file, `check-models.mjs` fails. Undo the line.
- `git diff` shows no change to product code outside step 1.
- Every chart in `docs/user-flows.md` shows on GitHub.

## Owner steps

- Before: merge my-personal-skills' branch, push the tag `house-style-v1.11.0`, update the plugin to 0.98.0.
- Before: Java 11 or later on the machine that builds this (`java -version`). TLC downloads itself.
- After: read what broke, if anything did, and say which fix goes first.

## Outcome

Built 2026-12-22 in two commits: 9f34114 (house-style 1.11.0, with no new finding, so no product line changed) and the
one ending in "(brief 28)" that starts "A checked model".

`verify-data-store` holds one model with 22 configs. With one window changing and nothing failing, all four rules hold.
Rule 4 holds everywhere. With two windows the code breaks the other three, in eight configs, and each path was done
again on the real store.

**The suspicions**

1. Confirmed: a rename between the two writes of a move leaves two tasks. One window is enough when the connection drops
   there.
2. The store would do it, but no screen sends a new name and a new list in one change. A replay keeps it, and the fix
   for the first closes it.

**Found besides**

- A window that read in the middle of a move can take the task out of every file. It is gone for good.
- A tick made in the middle of a move is lost, a delete there comes back, and a task added after it is there twice.
- A deleted row's id is used again, so a window that hasn't read since changes the wrong row. In Bookmarks a whole new
  folder goes.

**Filed:** [task 32](../todo/32-an-id-is-never-used-twice.md) (first),
[task 33](../todo/33-moving-a-task-is-one-write.md) and, from the chart of adding a task,
[task 34](../todo/34-a-task-that-couldnt-be-added-keeps-its-words.md). The model passes with 32 and 33 together, and not
with either one alone.

**Deviations:** a second replay file, `bookmarkStore.replay.test.ts`, because the id fault is worst in Bookmarks. A wiki
page of its own, `data-store.md`, because no page described this code.

**Checks run:** `npm run check` exit 0 (962 tests before, 971 now, 11 more that are expected to fail, 3 skipped). All 22
configs give the recorded result. One line added to `dataStore.ts` made `check-models.mjs` exit 1; undone. The write
order swapped in a scratch copy failed the replays. **Checks skipped:** the charts on GitHub itself, since nothing is
pushed; Mermaid 11.17.2 draws all three. **Owner steps:** say which fix goes first.
