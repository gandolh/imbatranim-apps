# Task 34: a task that couldn't be added keeps its words

**Depends on:** none.

**Builder:** Sonnet: one callback.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 28, from the chart of adding a task. It was seen in a test on the real screen.

## Context

You type a task with no connection and press Enter. "Could not add that task" comes up, the task leaves the list, and
the line you typed it in is empty. You have to type it again.

`handleAdd` in `accessories/apps/todo/src/Todo.tsx` empties the line as soon as it asks for the change. That is right,
because the task shows at once and the next one can be typed. But nothing puts the words back when the change fails:
`mutate` in `packages/shared/src/dataStore.ts` takes `onSuccess` only.

## Decisions

All settled. None is open.

- **The words come back into the line,** if it is still empty. If you are typing the next task already, that one stays.
- **The due date needs nothing:** it isn't cleared after a task is added.
- **The notice stays as it is.**
- **`mutate` gets an `onError` beside `onSuccess`,** which runs after the notice.

## Files you OWN

- `accessories/apps/todo/src/Todo.tsx`, `accessories/apps/todo/src/App.test.tsx`
- `packages/shared/src/dataStore.ts`: `action`, and its test

## Files you must NOT touch

- Any vendored folder

## What to do

1. Write the test: a folder that refuses every write, a task typed, Enter. The line holds the words again.
2. Add `onError` and use it.
3. `node vendor/house-style/bin/check-models.mjs sync verify-data-store`: the model doesn't cover `action`.
4. Take the sentence about it out of `docs/user-flows.md` and change the chart's "and its words are gone".

## Acceptance

- The test passes, and one more shows that a line with new words in it is left alone.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-22, in the commit whose subject ends in (brief 34). `Action.mutate` takes `onError` beside `onSuccess`,
and it runs after the notice. Todo puts the words back with it when the line is empty. Two tests in Todo's
`App.test.tsx` use a folder that refuses every write; the one for the words failed before the change. The model
`verify-data-store` passed every config as recorded and its record of the files was brought up to date.

**Checks run:** the touched tests and `check:fast`, exit 0; `format:check`; the model's sync. The full `npm run check`
runs once for this run of briefs, after the last one. **Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release.
