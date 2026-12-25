# Task 53: Git GUI asks only about what it shows

**Depends on:** 40, whose guard it uses.

**Builder:** Sonnet: two conditions in one component, with tests that hold an answer back.

**Before you start:** run `brief-board guide`.

Filed 2026-12-25 from what the builder of task 40 saw and left. Stored data stays as it is, and nothing a person sees
changes. The code was read again before filing. Line numbers are from that day.

## Context

Task 40 keeps a late answer of one repository out of another one's window. Two gaps are left in
`developer/apps/git-gui/src/GitGui.tsx`. Both were read in the code, not run.

- **The branch list belongs to the repository before.** While a second repository loads, `branches` still holds the
  first one's list, and the list is the one control that isn't greyed out while the window is busy
  (`developer/apps/git-gui/src/components/RepoBar.tsx:53`). `doSwitch` (line 304) sends the chosen name with the
  second repository's path. If a branch of that name exists there, the second repository changes its branch.
- **A refresh can bring back the diff of a file that is no longer picked.** `refresh` (line 196) reads the diff of the
  file that was picked when it began. When another file of the same repository is picked in the meantime, its diff
  comes first and the late one replaces it: the file's name and the lines under it don't match. "Stage hunk" then
  takes a hunk of the wrong file.

## Decisions

All settled. None is open.

- **A name is only sent to the repository whose list it came from.** `doSwitch` does nothing when the lists on the
  screen aren't the open repository's yet. The window remembers which repository its lists are from, beside the
  number of the load that task 40 keeps.
- **The list isn't greyed out and isn't emptied.** Both would be seen. Whether it should look busy like its
  neighbours is a drawing of its own, and this task doesn't ask for one.
- **The check runs again after the question about uncommitted changes,** because a person can take a minute to answer
  it.
- **A refresh writes its diff only while the same file and the same side (staged or not) are still picked.** The pick
  itself reads the diff again, so nothing is missing.
- **"Stage hunk" is held the same way:** its diff after the staging goes in only for the file that is still picked.

## Files you OWN

- `developer/apps/git-gui/src/GitGui.tsx`, `developer/apps/git-gui/src/GitGui.test.tsx`

## Files you must NOT touch

- `developer/apps/git-gui/src/components/`, `developer/apps/git-gui/src/recents.ts`, any vendored folder

## What to do

1. Failing tests first, each with an answer held back by hand: a branch picked while the second repository loads; the
   same with the question open; a refresh whose diff comes after another file was picked; a hunk staged while another
   file is picked.
2. The two conditions.
3. Take each condition out once and see a test fail for it.

## Acceptance

- No request to switch a branch goes out for a name from another repository's list, and none after a question that was
  answered late. Once the second repository has loaded, its own branches switch as today.
- After a late refresh the diff on the screen is the one of the picked file.
- The older tests of Git GUI pass unchanged.
- `npm run check` exits 0. Deploy step: the apps' release, then the OS's next pin, both the owner's.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 53), in `developer/apps/git-gui/src/GitGui.tsx`.

- The window remembers which repository its lists are from (`listsOf`, set together with the lists). `doSwitch` does
  nothing while that isn't the open repository, and asks again whether it is open after the question.
- A ref holds the picked file and its side. A refresh and "Stage hunk" write their diff only while the same one is picked.
- **A third way to the wrong name, found by the test of the question.** When the lists are replaced while the branch
  list is open, the kit's list reports that nothing is chosen, and the bar passes that on as a branch named "null". The
  window then asked "Switch to null?", and with a clean tree it sent that name to the second repository without a
  question. A name that isn't in the open repository's list is now ignored.

**Tests.** 13 new ones; those from before are unchanged. 12 failed first. The other one holds that a file that stayed
picked still gets its new diff. Nine conditions were taken out or loosened one at a time, and each made a test fail.

**Checks run:** `npm run check:fast` and the tests of Git GUI (78 passed). The full `npm run check` runs once for this
run's tasks, at its end; the last one's outcome has the result.
**Checks skipped:** a walk in a browser or in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
