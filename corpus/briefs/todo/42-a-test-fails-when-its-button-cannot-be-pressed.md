# Task 42: A test fails when its button can't be pressed

**Depends on:** none.

**Builder:** Sonnet: one test helper and the few clicks that go around it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A test can press a button that is greyed out and never notice. React ignores the click, the test goes on, and it
passes if nothing after it looks at the result. In brief 30 this hid a step of the stash test for a while.

- `clickButton` in `packages/shared/src/testing/render.tsx:46-52` throws when the button is missing, but it clicks a
  disabled one.
- `clickButtonByLabel` in `apps/cad/src/App.test.tsx:114-118` does the same.
- `accessories/apps/todo/src/App.test.tsx:95` clicks with `list?.click()`, and `apps/cad/src/App.test.tsx` clicks with
  a question mark in six places (lines 372, 382, 393, 397, 408 and 415). A missing element there is skipped without a
  word.

The helper of the Git tests, `confirmDialog` in `developer/apps/git-gui/src/GitGui.test.tsx:83-88`, throws for both
since brief 30. No app changes here.

## Decisions

All settled. None is open.

- **`clickButton` throws for a button that has `disabled` or `aria-disabled="true"`,** with the label in the message.
  The second form is Base UI's for a button that keeps its focus.
- **A click by `aria-label` gets a helper of its own beside it,** with the same two checks. The CAD tests,
  `pressLabelled` in the Git tests and the two label clicks in the Todo tests (lines 166 and 187) use it.
- **No click in a test uses `?.`.** The seven places above find their element first and throw when it isn't there.
- **No assertion gets weaker.** Where a test turns out to press a disabled button, the test gets the step that enables
  the button first. If the app really leaves it disabled, stop and write it down: that is a fault of the app and not
  of this brief.

## Files you OWN

- `packages/shared/src/testing/render.tsx`, `packages/shared/src/testing/index.ts`, and a new test file for the
  helpers
- `apps/cad/src/App.test.tsx`, `accessories/apps/todo/src/App.test.tsx`, `developer/apps/git-gui/src/GitGui.test.tsx`
- Any other test file of an app that fails because it pressed a disabled button

## Files you must NOT touch

- `vendor/imbatranim-ui/`, which has a helper of its own
- Any file of an app that isn't a test

## What to do

1. Test the two helpers: a missing button, a disabled one, one with `aria-disabled`, and one that can be pressed.
2. Change `clickButton`, add the second helper, and run every app's tests. Write down each test that fails and why.
3. Replace the seven clicks with a question mark, and the label clicks.

## Acceptance

- In a scratch copy, give the Save button in `apps/sheets/src/Sheets.tsx` a fixed `disabled`: the Sheets tests that
  press Save fail with the helper's message. Do the same with a renamed "Object snap settings" row in CAD. The outcome
  note has both messages.
- `grep -rnE "\?\.(click|dispatchEvent)\(" --include='*.test.tsx' apps accessories developer games packages` finds
  only clicks on `document.activeElement`.
- The number of tests is the one of before plus the new ones, and none is skipped that ran before.
- `npm run check` exits 0.
