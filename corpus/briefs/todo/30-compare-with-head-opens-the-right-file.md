# Task 30: Compare with HEAD opens the right file

**Depends on:** imbatranimOS' task 182, which adds `top` to the status answer.

**Builder:** Sonnet: one path.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

"Compare with HEAD" opens the changed file beside its last committed version, also when the Git app shows a folder
inside a repository.

`developer/apps/git-gui/src/GitGui.tsx:271` joins the opened folder and the path from the list. The path starts at the
top of the repository, so with `proj/sub` open it asks for `proj/sub/sub/f`, which doesn't exist.

## Decisions

All settled. None is open.

- **Join `top` and the path.** Where the answer has no `top`, because the system is older, the app joins as today.
- **Every other place that builds a file's path from the list uses the same function.**

## Files you OWN

- `developer/apps/git-gui/src/` and its tests

## Files you must NOT touch

- Any vendored folder

## What to do

1. Write one function for the path and test it with and without `top`.
2. Use it wherever `repo.path` meets a path from the list.

## Acceptance

- With `proj/sub` open, Compare shows `proj/sub/f`.
- `npm run check` exits 0. Deploy step: the apps' release, after the system's, the owner's.
