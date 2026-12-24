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

---

## Outcome (2026-12-24)

Built in one commit, "Compare with HEAD opens the right file (brief 30)". It reaches people with the apps' release, after
the system's deploy, the owner's.

**The path.** `developer/apps/git-gui/src/lib/repoPath.ts` has `filePath(repo, listedPath)`, the status answer's `top`
joined with the listed path, and `gitPath(repo)`, the folder every git call names: `top` once a status has named it, the
opened folder until then or when the system gives none. An empty `top` is the root itself. Compare was the only place
that joined the opened folder and a listed path.

**One more case, added on the way in.** Git runs at the repository's top since imbatranimOS task 182, so a switch to a
branch without the opened folder removes it, and the next call for it answers 404. Every call after a status that carries
`top` now asks at `top`. The window's label and the recent repositories keep the opened folder. An answer that comes after
another repository was opened doesn't change where that one's calls go.

**Left as it is.** Opened again from the recents while that branch is checked out, the folder doesn't exist, so the
system answers 404 and the app takes it off the list, as it does with any folder that is gone.

**Tests.** `lib/repoPath.test.ts` holds the path with `top` empty, one folder, two folders, and without it.
`GitGui.test.tsx` runs the window against a stand-in for the system's git answers. Before the change Compare asked for
`proj/sub/sub/f`, all the calls went to `proj/sub`, and the switch ended in "Repository directory not found". Two
window tests passed before too, a system without `top` and the late answer; one, a single diff per refresh, was written
after the change. 26 breaks were tried in a copy, among them each git call sent back to the opened folder, one at a time;
each failed a test, and those two and the refresh one were seen to fail there.

**Checks run:** `npm run check`, exit 0 (1,145 tests passed, 3 skipped). `bash corpus/lint.sh`, OK.
**Checks skipped:** a walk in the OS, and a run against the system's own git service.
**Owner steps:** the apps' release, after the system's deploy.
