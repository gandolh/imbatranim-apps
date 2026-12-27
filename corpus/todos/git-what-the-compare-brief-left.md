---
title: Git, what the Compare brief left
created: 2026-12-24
status: open
blocked-by: the system's app catalog points at 4ad7500 or later and is deployed
tags: [git-gui]
---

# Git, what the Compare brief left

Promoted on 2026-12-24 to [task 40](../briefs/done/40-a-late-git-answer-never-fills-another-repository.md), [task
41](../briefs/done/41-a-stash-can-be-made-without-a-label.md) and [task
42](../briefs/done/42-a-test-fails-when-its-button-cannot-be-pressed.md), and on 2026-12-27 to
[task 66](../briefs/done/66-git-guis-recents-keep-a-folder-missing-on-one-branch.md). What is still open is marked below.

Left by [task 30](../briefs/done/30-compare-with-head-opens-the-right-file.md). All in `developer/apps/git-gui/src/`.

1. (Done 2026-12-25.) **A stash can't be made without a label.** `GitGui.tsx` calls the label optional, but the kit's prompt keeps its
   button disabled while the field is empty. Either the prompt allows an empty answer here, or the word "optional"
   goes.
2. (Done 2026-12-25.) **A slow answer for a repository already left still fills the list of the one now open.** Task 30 keeps such an
   answer's `top` away from the open repository; its entries, log, branches and stashes are still written. It was
   there before task 30.
3. (Done 2026-12-27.) **Reopening a folder from the recents while a branch without it is checked out** answers 404, and the app drops it
   from the recents as it does with any missing folder. Worth a look after the system's deploy: keep it in the
   recents, or say why it went. Until then it stays as it is.
4. (Still open.) **Who the fix reaches.** The system lets an app open a repository only when the app was given the repository's top
   folder. A person who picked `proj/sub` alone is still refused; one who gave `proj` and opened `proj/sub` gets the
   fix. Try both in the walk after the deploy.
5. (Done 2026-12-25.) **A test helper that clicks with `button?.click()` passes on a missing or disabled button.** It hid the stash step
   at first. The helper should throw.
