# Task 66: Git GUI's recents keep a folder that one branch doesn't have

**Depends on:** none.

**Builder:** Sonnet: one field in the recents and one more question to git, with the window's stand-in for tests at
hand.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Git GUI can be opened on a folder inside a repository, and it keeps that folder in its list of recent repositories.
When a branch without the folder is checked out, opening it from the list says "Repository directory not found", and
the app takes it off the list, though the repository is there and other branches have the folder.

`openRepo` in `developer/apps/git-gui/src/GitGui.tsx:162-179` asks git about the opened folder, and a 404 from the
list calls `forget` (line 175). An open window doesn't have this fault: since brief 30 it asks at the repository's top
once git has named it (`gitPath` in `developer/apps/git-gui/src/lib/repoPath.ts:3`). The list keeps only `root` and
`path` (`developer/apps/git-gui/src/recents.ts:23`), so a reopened folder starts without that knowledge. Left by the
builder of brief 30. Read in the code, not run.

## Decisions

All settled. None is open.

- **The list remembers the repository's top beside the folder,** when git named one and it isn't the folder itself.
  The field is optional, and an entry without it works as today.
- **A 404 for the folder is asked again at the top,** when the entry has one. An answer there opens the repository as
  a switch in an open window does: the same lists, under the name of the folder it was opened with, and the entry
  stays.
- **The folder is asked first.** It may have become a repository of its own since, and the top would then show the
  wrong one.
- **The entry goes only when the top answers 404 too.** Any other answer for the top leaves it, and the window shows
  the first answer's message, as today.
- **The first answer's message isn't shown while the second is under way.**
- **A 403 for the folder works as today.**
- **No new word,** because the repository opens. The list looks the same.
- **Stored data stays as it is:** no entry is rewritten when the app starts. An entry gets its top the next time it is
  opened, when the list is written anyway.

## Files you OWN

- `developer/apps/git-gui/src/recents.ts`, `developer/apps/git-gui/src/types.ts`,
  `developer/apps/git-gui/src/GitGui.tsx`, and the two tests beside them

## Files you must NOT touch

- `developer/apps/git-gui/src/lib/repoPath.ts`, any vendored folder

## What to do

1. Write the failing test: open `proj/sub`, switch to the branch "bare" as "stays open on a branch that doesn't have
   the folder" does, close the repository, and open it from the list.
2. Add the field and the second question. Every write after an `await` asks `isOpen`, as brief 40 left it.
3. The one assertion that compares the whole list file gets the new field. No other test changes.

## Acceptance

- The reopened repository shows its changes and the branch "bare", under `proj/sub`, and is still first in the list.
- With the whole repository gone, both answers are 404 and the entry goes, as today.
- With 403 or 500 for the top, the entry stays and the message is the one of today.
- A list file without the new field opens, and is byte for byte the same until a repository is opened.
- Another repository opened while the second question is under way isn't changed by its answer.
- `npm run check` exits 0. A walk in the OS is part of the next one after a deploy: say so.

## Outcome

Built 2026-12-27, in the commit whose subject ends in (brief 66).

- **The list.** An entry of `recents.json` has an optional `top`, which `remembered` in `developer/apps/git-gui/src/recents.ts`
  writes only when git named one and it isn't the folder itself. An empty `top` is the root. One that isn't text is passed over.
- **The second question** is inside `reload` in `developer/apps/git-gui/src/GitGui.tsx`, under the same turn as the first, so it
  can't take the window from a repository that was opened meanwhile. Until it is answered the window is busy and has no message.
- **When the entry goes:** the folder is refused (403), as before; it isn't found and has no known top, as before; or neither the
  folder nor the top is found. In every other case it stays. The message is always the first answer's.
- **A folder that became a repository of its own** is asked first and answers, and its entry loses the top.
- **A folder left before the top answered** is still settled in the list: it moves to the front when the top answers, and goes when
  the top isn't found. The repository now open isn't touched.
- **Refresh after a failed second question** asks for the folder only, as an open window without a known top does.

**Tests.** 14 new ones in `GitGui.test.tsx` and two in `recents.test.ts`, against the stand-in for git's answers. 13 of them failed
on the code before, and so did the one assertion that compares the whole list file, which has the new field. The other three hold
what stays: a refused folder, a failed question, and a folder that is its own repository. No other test changed. Twenty rules
were broken one at a time, and each was caught.

**Checks run:** the full `npm run check`, once for tasks 65 and 66, after the last change of the code: exit 0, 1609 tests passed and 3
skipped, none of them of these tasks.
**Checks skipped:** a run against the system's own git service, and a walk in the OS: that is part of the next one after a deploy,
with the open point in [the todo](../../todos/git-what-the-compare-brief-left.md) on who the fix reaches.
**Owner steps:** the apps' release, then the OS's next pin.
