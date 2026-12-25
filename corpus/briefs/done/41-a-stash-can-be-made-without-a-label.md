# Task 41: A stash can be made without a label

**Drawing:** design/41-a-stash-can-be-made-without-a-label/, approved 2026-12-25. Where a number here and the drawing
differ, the drawing wins.

**Depends on:** none.

**Builder:** Sonnet: one small dialog from the kit's parts and its tests, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Git GUI asks for "An optional label" when it stashes, but its Stash button stays grey until something is typed. So a
stash without a label can't be made, though git makes one and gives it a name of its own.

`doStash` in `developer/apps/git-gui/src/GitGui.tsx:320-336` is ready for it: it sends no message for an empty label
(line 330). The kit's prompt isn't: `vendor/imbatranim-ui/src/components/PromptDialog.tsx:54` and `:62` ignore Enter
and disable the button while the field is empty. The system runs a plain `git stash push` when no message comes. Seen
by the builder of brief 30.

## To draw first

The Stash dialog in Git GUI with its field empty, today beside the new one, in light and dark. The words, the size and
the places stay. The only change: the Stash button is in its normal colour and can be pressed. Beside it the tip of
the Pop button for such a stash, which has git's own name: `Pop “WIP on main: abc1234 First”`.

## Decisions

All settled. None is open.

- **The empty label is allowed, and "optional" stays.** Git allows it, and the message already promises it.
- **The app builds this one dialog itself,** from the kit's `Dialog`, `Input` and `Button`, with the texts, the
  classes and the order of the kit's prompt. A new option in the kit would have to wait for a release of the system,
  for one caller.
- **Enter in the empty field stashes too.** Cancel, Esc and the X still stash nothing.
- **The other prompts keep the kit's rule.** A branch, a list and a bookmark folder need a name.
- **Stored data stays as it is:** the call is the one that is sent today, without its `message`.

## Files you OWN

- `developer/apps/git-gui/src/GitGui.tsx` (only `doStash` and where its dialog is drawn),
  `developer/apps/git-gui/src/GitGui.test.tsx`
- A new component file for the dialog in `developer/apps/git-gui/src/components/`

## Files you must NOT touch

- `vendor/imbatranim-ui/`

## What to do

1. Write the failing test: open the dialog, type nothing, press Stash, and look at the call.
2. Build the dialog from the kit's parts and use it in `doStash`.
3. Capture it in light and dark and compare it with the drawing.

## Acceptance

- The built page or window is captured beside the pictures in `design/41-a-stash-can-be-made-without-a-label/`, and
  the outcome names every difference.
- With an empty field, Stash and Enter each send one stash call without a message.
- With a label typed, the call is the one of today. Spaces alone count as empty.
- Cancel, Esc and the X send nothing.
- "asks at the repository's top once a status has named it, whatever the button" passes unchanged.
- The captures match the drawing, and beside a capture of today's dialog only the button's colour differs.
- `npm run check` exits 0.

## Outcome

Built 2026-12-25, in the commit whose subject ends in (brief 41). The dialog is
`developer/apps/git-gui/src/components/StashDialog.tsx`, from the kit's `Dialog`, `Input` and `Button`; `doStash` sends the
call.

- With an empty field, or one with spaces alone, Stash and Enter each send one call without `message`. With a label the call
  is the one of before.
- Cancel, Esc and the X send nothing, and the next dialog starts empty, as the kit's prompt does. A press beside the dialog
  doesn't close it, as before.
- The stash goes to the repository the dialog was opened for, as before.

**Beside the drawing.** Captured at the drawing's size in light and dark. Beside a capture of the code before, the only
pixels that differ are in the box of the Stash button, 87 by 47 at double size. Beside the drawing no difference is seen; its
pictures are compressed, so they can't be compared pixel by pixel. The tip of the Pop button reads
`Pop “WIP on main: abc1234 First”`.

**Tried with git** on an invented repository: a stash without a message is listed as "WIP on main: 38bfb02 First", one with
a message as "On main: for later".

**Tests.** 10 new ones. The four for a stash without a label failed before the change; the others hold what stays. "asks at
the repository's top once a status has named it, whatever the button" passes unchanged. 13 rules were broken one at a time,
and each was caught.

**Checks run:** `npm run check:fast` and the tests of Git GUI. The full `npm run check` runs once for this run's tasks, at its
end.
**Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release, then the OS's next pin.
