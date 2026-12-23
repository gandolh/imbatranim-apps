# Task 35: Todo renames a list

**Depends on:** none.

**Builder:** Sonnet: one button and one small change to the store.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day. The code was read again before filing. Line numbers are from that
day.

## Context

You can correct the name of a list in Todo. Today a list keeps the name it was made with, so for another name you delete
it, make a new one and move every task.

The row of lists in `accessories/apps/todo/src/Todo.tsx` has "New list" (`:255-263`) and, for the open list, "Delete this
list" (`:264-274`). Task 31 took `renameList` out of the store, because no screen used it.

## Decisions

All settled. None is open.

- **Todo gets a button that renames the open list.** This is the owner's answer, 2026-12-23. It works as Bookmarks'
  "Rename folder" does (`accessories/apps/bookmarks/src/Bookmarks.tsx:281-291`): the kit's prompt with the name in it.
- **It stands before "Delete this list"** at the right end of the row, and like that one it shows only while a list is
  open. Its icon is `Edit2`, which Bookmarks uses, at the size of its neighbours. Its label and its tooltip are
  `Rename this list`.
- **The prompt's words:** title `Rename list`, message `List name`, button `Rename`. An empty name can't be sent, because
  the kit's prompt doesn't allow it.
- **The same name again does nothing,** and nothing is written.
- **A name has the rules of a new list:** 100 characters at most, through `checkListName`
  (`accessories/apps/todo/src/store/todoOps.ts:25`). When it can't be saved, the notice says "Could not rename that list"
  in the form the other changes have.
- **The list keeps its id, its place and its tasks.** The name is in the list's own file, so it is one write.
- **The two functions come back as they were** before the commit "Exports nobody uses go (brief 31)": `renameList` in the
  store and `useRenameListMutation`.

## Files you OWN

- `accessories/apps/todo/src/Todo.tsx`, `accessories/apps/todo/src/App.test.tsx`
- `accessories/apps/todo/src/store/todoOps.ts`, `accessories/apps/todo/src/store/todoStore.test.ts`
- `accessories/apps/todo/src/queries/todosQueries.ts`
- `.claude/skills/verify-data-store/SKILL.md`: one sentence, and `model.json` beside it through its `sync`

## Files you must NOT touch

- Any vendored folder, `accessories/apps/todo/src/store/todoFiles.ts`, `packages/shared/`

## What to do

1. Write the tests. In the store: a renamed list keeps its id, position and tasks, an empty name and one of 101 characters
   are refused, and a list that is gone is refused. On the screen: open a list, press the button, change the name; the
   button of the list has the new name, and only the list's file was written.
2. Bring back `renameList` and `useRenameListMutation`. `git log -S renameList` finds the commit that took them out.
3. Add the button and its prompt to `Todo.tsx`. The space that pushes "Delete this list" to the right (`ml-auto`, `:270`)
   moves to the new button.
4. Put `renameList` back into the sentence of `SKILL.md` about changes that need only step 3 (`:64-65`). Then run that
   step: `node vendor/house-style/bin/check-models.mjs sync verify-data-store`.
5. In `corpus/wiki/status.md:123` take out "Todo has no way to rename a list".

## Acceptance

- Rename "Work" to "Office": the button in the row, the line "Add to Office…" and the tasks' choice of lists all have the
  new name.
- With the network gone the old name comes back and one notice says that the list wasn't renamed.
- `accessories/apps/todo/src/store/todoStore.replay.test.ts` passes unchanged, and so do the tests `App.test.tsx` and
  `todoStore.test.ts` have today.
- `npm run check` exits 0, with the model's check in it. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-23, in the commit whose subject ends in (brief 35). `renameList` and `useRenameListMutation` are back as
they were, and `Todo.tsx` has the button and its prompt. Three store tests and three screen tests (the new name in the
row, the add line and a task's choice of lists with one write; the same name writes nothing; a refused write brings the
old name back with one notice) failed before the change and pass now. The sentence in `verify-data-store`'s `SKILL.md`
names `renameList` again, and its `sync` passed every config as recorded.

**Checks run:** `npm run check`, exit 0; the model's sync; screenshots of the row and the prompt at 360 by 480, the app
alone over a stand-in for the desktop's files. **Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release.
