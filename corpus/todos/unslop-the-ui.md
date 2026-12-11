---
title: Unslop imbatranim-apps' UI text and look
created: 2026-12-01
status: promoted
---

Promoted to [brief 22](../briefs/done/22-unslop-the-ui-text-and-look.md) on 2026-12-11.
The findings and the reasons are in [the wiki page](../wiki/ai-tells.md). This todo waits for the owner's go on it and
on its eight owner calls. No brief is filed yet. Quoted strings keep the source's curly quotes. Every row is a Change;
a visual change to anything the approved design draws is an Owner call and stays on the page.

## The words

### CAD

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/cad/src/engine/commands/registry.ts:108` | `"Enter color number (1–255):"` | `"Enter color number (1 to 255):"` | 13 (en dash as a range) |
| `apps/cad/src/engine/commands/registry.ts:222` | `"Enter new color (1–255, ByLayer, ByBlock) <ByLayer>:"` | `"Enter new color (1 to 255, ByLayer, ByBlock) <ByLayer>:"` | 13 |
| `apps/cad/src/engine/geom/edit.ts:58` | `The offset would be smaller than nothing.` | `The offset radius would be zero or less.` | 31 (a figure for a plain fact; one character shorter) |
| `apps/cad/src/engine/geom/edit.ts:62` | `The offset would be smaller than nothing.` | `The offset radius would be zero or less.` | 31 (the arc case) |
| `apps/cad/src/shell/useCadFile.tsx:85` | `CAD cannot write DWG: Save offers` | `CAD cannot write DWG, so Save offers` | 14 (colon as a connector) |

### PDF

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/pdf/src/forms/FormsPanel.tsx:107` | `Render the current values onto the page canvas` | `Show the current values on the page` | 31 |
| `apps/pdf/src/forms/FormsPanel.tsx:118` | `Bake all field values into the page and remove the widgets` | `Write all field values into the page and remove the form fields` | 26, 31 |
| `apps/pdf/src/organize/OrganizeView.tsx:194` | `<span>page(s)</span>` | `<span>{everyN === "1" ? "page" : "pages"}</span>` | 24 (the "(s)" hedge) |

### Git GUI

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `developer/apps/git-gui/src/GitGui.tsx:244` | `Throw away your changes to ${paths[0]}? This cannot be undone.` | `Discard your changes to ${paths[0]}? This cannot be undone.` | 11 (the dialog title, button and toast say Discard) |
| `developer/apps/git-gui/src/GitGui.tsx:245` | `Throw away your changes to these ${paths.length} files? This cannot be undone.` | `Discard your changes to these ${paths.length} files? This cannot be undone.` | 11 |
| `developer/apps/git-gui/src/GitGui.tsx:303` | `Branch name: letters, digits and - _ / . are allowed` | `A branch name can use letters, digits and - _ / .` | 14 |

### REST API client

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `developer/apps/rest-api-client/src/RestApiClient.tsx:113` | `That isn’t the earlier saved requests` | `That isn’t the file with the earlier saved requests` | 28 (the sentence has no noun for the file) |
| `developer/apps/rest-api-client/src/components/Sidebar.tsx:102` | `"—"` | `"none"` | 13 (the blank shown when a history entry has no status: `{entry.status \|\| "—"}`) |

### Games (outside the brief's named paths, same repo)

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `games/apps/minesweeper/src/Minesweeper.tsx:191` | `Cleared!` | `Cleared.` | 20 (exclamation mark in a neutral message) |

### Marketplace descriptions (the JSON the desktop's catalog lists; the detector can't read JSON)

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `games/os/descriptor.template.json:22` | `Flags, chords and best times — the classic` | `Flags, chords and best times, the classic` | 13 |
| `games/os/descriptor.template.json:43` | `Klondike — draw 1 or 3, unlimited undo, auto-finish` | `Klondike, draw 1 or 3, unlimited undo, auto-finish` | 13 |

Searched, with `grep -F` for each today cell: every `*.test.*` file, the Playwright specs in `tools/browser/`, `tools/`
and `README.md`. Only `README.md:23` echoes a descriptor line ("Klondike, draw 1 or 3", no dash), so nothing asserts on
these strings. A descriptor edit also needs an OS commit that copies the file and moves the pin (`os/README.md`). Owner call 1, if taken, adds the files in that row.

## The look

| File and line | Today | Fix | Rule |
|---|---|---|---|
| `apps/pdf/src/editor/PageAnnotateLayer.tsx:256` | `shadow-[0_10px_28px_rgba(0,0,0,0.4)]` on the note editor popover, with a 1 px `border-outline-variant` | `shadow-(--k-shadow-menu)`, the kit's menu shadow that `vendor/imbatranim-ui/src/components/Popover.tsx:48` uses | `gpt-thin-border-wide-shadow`. Not drawn: the class dates from 2026-10-21 (`git log -S`), before the board |
| `apps/pdf/src/Pdf.tsx:246` | `backdrop-blur-sm` on the drop overlay, with `bg-surface/80` and a dashed primary border | Drop `backdrop-blur-sm`; the 80% veil and the dashed edge already mark the drop target | Glass blur over content (slop test: gratuitous effect). Not drawn: the class dates from 2026-10-21 (`git log -S`), before the board |
