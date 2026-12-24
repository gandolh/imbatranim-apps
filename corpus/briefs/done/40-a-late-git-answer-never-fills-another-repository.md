# Task 40: A late git answer never fills another repository

**Depends on:** none.

**Builder:** Sonnet: one guard around the answers of a load, and tests that hold an answer back.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Git GUI can show one repository's files under another one's name. Close a repository while it still loads and open a
second one: when the first answer comes, its changed files, log, branches and stashes replace those of the second. The
buttons work again at that moment, so Discard would ask about files of the wrong repository.

`reload` in `developer/apps/git-gui/src/GitGui.tsx:104-138` takes an answer for any repository. Only `top` is kept
away from a repository that isn't the asked one (lines 117-119). These are written without a look at what is open now:

- the four lists and the ticks (lines 120-124);
- the four empty lists and the message, when the late answer is an error (lines 127-131);
- the busy mark, which goes off while the open repository still loads (line 134).

An action does the same. `run` (lines 202-219) awaits a git call and then reloads the repository it was started in,
even when that one was left. After a slow commit it also empties the message box (line 349), which may hold words for
the other repository by then.

Seen by the builder of brief 30, who left it. Read in the code, not run.

## Decisions

All settled. None is open.

- **An answer counts only while its repository is the open one and no newer load of it has started.** A ref holds the
  open repository's root and path and the number of its latest load. A number alone isn't enough: the reload after an
  action of the left repository would be the newest load.
- **One function answers "is this still the open one?",** and every write after an `await` asks it: in `reload`,
  `refresh` and `run`, and in what the actions do once their call is through (selection, diff, message, tab).
- **An action of a repository that was left ends quietly in the window.** It isn't stopped, its notification still
  comes, and its error goes into that notification only. The reload after it isn't sent.
- **Amend asks nothing about a repository that was left.** When its last message comes late, no dialog opens.
- **Opening and closing a repository set the busy mark themselves,** so a guarded answer can't leave it on.
- **The recents work as today.** A repository that opened late is still remembered, and one that is gone is still
  forgotten.
- **Nothing new is shown.** While the second repository loads, the window shows what it shows today.

## Files you OWN

- `developer/apps/git-gui/src/GitGui.tsx`, `developer/apps/git-gui/src/GitGui.test.tsx`

## Files you must NOT touch

- `developer/apps/git-gui/src/lib/repoPath.ts`, `developer/apps/git-gui/src/recents.ts`
- Any vendored folder

## What to do

1. Write the failing tests first. "doesn't take the top of a repository that was left before it answered" in
   `developer/apps/git-gui/src/GitGui.test.tsx` already holds back a first answer: do the same and look at the lists.
2. Add the ref and the function, and put the guard on every write after an `await`.
3. Take the guard out of one place at a time and see a test fail for each.

## Acceptance

- The first repository's status is held back and the second one opens: the lists are the second one's, before and
  after the late answer. The same when the late answer is a 404 and when it is a 500.
- While the second one still loads, the late answer doesn't switch its buttons on.
- A commit that ends after another repository was opened leaves that one's message box and lists alone, and says
  "Committed".
- Two refreshes of one repository, answered in the wrong order, show the later one's answer.
- Every test that `developer/apps/git-gui/src/GitGui.test.tsx` has today passes unchanged.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 40), in `developer/apps/git-gui/src/GitGui.tsx`.

- A ref holds the open repository and the number of the latest load. `isOpen(asked, load)` compares an answer with it, and
  every write after an `await` asks it. An action asks it without a number, so a reload in between doesn't stop it from
  emptying the message box.
- An action confirmed in a dialog after its repository was left still runs, on the repository it was confirmed for. It
  doesn't grey out the open one's buttons.
- A repository that answers late is still put in the recents.
- `run` no longer switches the busy mark off after its reload. The reload does that itself.

**Tests.** 14 new ones, and the ones from before are unchanged. 12 failed first for the right reason. The one about two
loads answered in the wrong order failed first for a mistake in the test, and the one about the diff after a late refresh
was written later: both were then seen to fail with their guard taken out. 20 guards and marks were taken out or loosened
one at a time, and each made a test fail. `setBusy(false)` on closing has no test, because nothing on the start page reads it.

**Checks run:** `npm run check:fast` and the tests of Git GUI (65 passed). The full `npm run check` runs once for this
run's tasks, at its end; the last one's outcome has the result.
**Checks skipped:** a walk in a browser or in the OS.
**Owner steps:** the apps' release.
