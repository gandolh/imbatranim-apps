---
title: Git, what the Compare brief left
created: 2026-12-24
status: open
tags: [git-gui]
---

# Git, what the Compare brief left

Left by [task 30](../briefs/done/30-compare-with-head-opens-the-right-file.md). All in `developer/apps/git-gui/src/`.

1. **A stash can't be made without a label.** `GitGui.tsx` calls the label optional, but the kit's prompt keeps its
   button disabled while the field is empty. Either the prompt allows an empty answer here, or the word "optional"
   goes.
2. **A slow answer for a repository already left still fills the list of the one now open.** Task 30 keeps such an
   answer's `top` away from the open repository; its entries, log, branches and stashes are still written. It was
   there before task 30.
3. **Reopening a folder from the recents while a branch without it is checked out** answers 404, and the app drops it
   from the recents as it does with any missing folder. Worth a look after the system's deploy: keep it in the
   recents, or say why it went.
4. **Who the fix reaches.** The system lets an app open a repository only when the app was given the repository's top
   folder. A person who picked `proj/sub` alone is still refused; one who gave `proj` and opened `proj/sub` gets the
   fix. Try both in the walk after the deploy.
5. **A test helper that clicks with `button?.click()` passes on a missing or disabled button.** It hid the stash step
   at first. The helper should throw.
