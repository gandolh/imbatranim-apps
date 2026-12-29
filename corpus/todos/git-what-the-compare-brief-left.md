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
[task 66](../briefs/done/66-git-guis-recents-keep-a-folder-missing-on-one-branch.md).

Sorted on 2026-12-29: the list is shortened to what is still open. Items 1, 2 and 5 were built by tasks 41, 40 and 42 on
2026-12-25, and item 3 by task 66 on 2026-12-27.

Left by [task 30](../briefs/done/30-compare-with-head-opens-the-right-file.md). All in `developer/apps/git-gui/src/`.

4. (Still open.) **Who the fix reaches.** The system lets an app open a repository only when the app was given the repository's top
   folder. A person who picked `proj/sub` alone is still refused; one who gave `proj` and opened `proj/sub` gets the
   fix. Try both in the walk after the deploy.
