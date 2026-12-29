---
summary: Current snapshot (2026-11-05), per app. All five apps built on main and walked in the OS; imbatranimOS retired its built-in Docs, Slides, Sheets and PDF apps on 2026-10-28 and pins this repo in its catalog. Since 2026-11-05 Save as opens in the file's folder (Slides, CAD) and the suite is a service whose server only CAD starts, on its first DWG; imbatranimOS's catalog pins `1b4394f` (moved 2026-11-05). Briefs 01-03 are done. Three more groups beside Office: Games (2026-11-06), Accessories, Todo and Bookmarks with their data in system.data files, and Developer, Git GUI and the REST API Client (both 2026-11-09). Owner steps. Since 2026-11-11 the repo is formatted at width 120 and gated by `npm run check` (the house-style harness).
updated: 2026-12-24
---

# Status — 2026-11-05

**Phase: built, walked, and replacing the built-ins.** `main` holds all five
apps; `npm run build:os` builds them into `dist/os`, and
`os/descriptor.template.json` lists them. Pushed through `08ae15a`
(2026-11-01). Briefs 01-03 (written 2026-11-03) were built on 2026-11-05 and
are not pushed; brief numbering restarted at 01 on 2026-11-02 (see
[log.md](../log.md)).

## By app

- **Scaffold and build** (2026-10-21). npm workspaces, one Vite library build
  per app, the shared kit external, run unchanged in the OS's install
  container ([architecture.md](architecture.md)).
- **Docs** (2026-10-22, find-as-you-type 2026-10-28). Several windows each
  type their own file; a caret shows in unfocused windows, lived with
  ([docs-app.md](docs-app.md)).
- **CAD** (2026-10-22, DWG 2026-10-28). DXF read and write, our own Canvas 2D
  renderer; TRIM and EXTEND take the short stub at a corner; `.dwg` opens
  through the suite's server; Save on it offers the `.dxf` in its folder, and
  Save as opens in the drawing's folder (2026-11-05); the first file opens
  again from the disk (2026-12-22) ([cad.md](cad.md)).
- **The server** (2026-11-12). In the house code structure: `server.ts`,
  `config.ts`, `features/health` and `features/dwg`, one error handler, the zod
  provider on `/health`; the start command is now `node server/src/server.ts`,
  so the OS's catalog copy needs a re-pin to this commit with the new command.
  Closing the server kills a running conversion's child (2026-11-15).
- **Slides** (2026-10-22, walked 2026-10-27). Edits patch the package in
  place; untouched parts stay byte identical; the first file opens again from
  the disk, and a save that ends late can't rename the deck opened after it
  (2026-12-22) ([slides.md](slides.md)).
- **Sheets** (2026-10-22, walked 2026-10-27). Formulas in a worker and sheets
  sized past row 1000 (both 2026-10-28); a save waits for the first
  calculation (2026-11-05); a refused file picked again is read again
  (2026-12-22); a save keeps filled formulas, lines, styled words and truth
  values, dates in a CSV, widths, heights, merges, frozen panes and hidden
  parts (2026-12-23) ([sheets-save.md](sheets-save.md)).
- **PDF** (2026-10-22, walked 2026-10-28). PDF Viewer and norPDF in one app;
  first page 574 ms against PDF Viewer's 534 in the OS ([pdf.md](pdf.md)).

## The other groups

- **Games** (2026-11-06, `647580f`): Minesweeper and Solitaire, from the OS's
  built-ins (imbatranimOS brief 64); one root workspace folder, `games/`.
- **Accessories** (2026-11-09, `1a04603`, `ebc2be6`): Todo and Bookmarks,
  from the OS's built-ins (imbatranimOS brief 75). Their data is JSON files in
  each app's own folder through `system.data`, which the OS moved once from
  its database; `packages/shared/src/dataStore.ts` (moved there 2026-11-09
  for Developer) is the store the window and the hooks share. Todo exports
  `Background`, Bookmarks `commandSources`. Not pushed; the walk in the OS
  is owed.
  Since 2026-12-22 a checked model covers the store: two windows can lose or
  double a task ([data-store.md](data-store.md)), tasks 32 and 33.
- **Kit** (2026-11-19). The snapshot is at imbatranimOS `a2e7636`; the apps' focus workarounds the kit now covers are gone, CAD's menu guard and the REST sidebar's width wrapper with them ([log.md](../log.md)).
- **Developer** (2026-11-09, `4ef5f5a`): Git GUI and the REST API Client,
  from the OS's built-ins (imbatranimOS brief 76). Git and the request proxy
  stay the OS's services. Git GUI's recent repositories are `recents.json`
  in its state folder, and each is also one of its OS recents (a folder),
  which is what reopens it in a new window; the REST client's collections
  were already in its data folder. Not pushed; the walk in the OS is owed.

## In imbatranimOS

On 2026-10-28 the OS retired its built-in Docs, Slides, Sheets and PDF
Viewer/norPDF (versions 1.57.0 to 1.59.0, pushed) and pinned this repo at
`909c321`. The pin moved to `aa626c2` on 2026-11-03 (the static suite, the
row-1000 fix, the kit on the two themes) and to `1b4394f` on 2026-11-05 (OS
commit `eb12677`: the service template, Save as in the file's folder, Sheets'
save waiting for the first calculation); neither is pushed yet. The OS also
starts a kit app's import when its window opens, its answer to PDF's 40 ms
first-page gap; the measurements are in its own corpus.

## Owed by the owner


- Push this repo's `main` before imbatranimOS's: the OS's Office catalog entry
  pins `1b4394f` of this repo (moved 2026-11-05, the service template) and
  clones it from GitHub at install.
- File the Univer report whose text is in brief 03's outcome, if wanted.
- After the OS is deployed, install Office from Settings → Marketplace on the
  live machine; the built-ins are gone, so until then it has no office editor.

## Open briefs

Written 2026-11-03 from the open todos, in a grill with the owner; all three
done 2026-11-05.

In the backlog since 2026-11-06, from imbatranimOS's research on
imbatranim-apps, grilled with the owner the same day:
- [Brief 06](../briefs/done/06-pdf-decodes-jpeg2000-and-jbig2-images.md),
  built 2026-11-06: PDF ships pdf.js's JPEG2000, JBIG2 and colour decoders
  (a PDF's scripts still off) and the invariant now reads "WebAssembly only
  from an npm package". Tests pass in Node; the walk in the OS needs
  imbatranimOS brief 67 running.
- `cad-reads-dwg-in-the-tab` was dropped: DWG conversion stays on the
  suite's server.

This repo was renamed imbatranim-apps on 2026-11-06 (imbatranimOS brief 63),
with Office as its first group; words only. Left to the owner: rename the
GitHub repository, then point `origin` at it.

Brief 07 (2026-11-10, `40450da`): the kit snapshot at imbatranimOS `dcdb648`, Base UI 1.9.0 pinned; no kit source change; the desktop walk is not done.

Brief 08 (2026-11-11): the house-style harness. Formatted at width 120 (`8fbe7dd`), `vendor/house-style/` 1.0.0, typed lint, `npm run check` and `check:fast`, `.claude/rules/` and a root `CLAUDE.md`. `check-structure` runs `--warn-only` until brief 10; `check-base-ui` is already strict (no finding).

Brief 09 (2026-11-12, `cb60886` to `46e9471`): the kit snapshot at imbatranimOS `ea84fac`; the apps use the kit's `Toggle`, `RadioGroup`, `Tabs`, `Checkbox` and `Select`, the form dialogs hold on an outside press, every size is a named scale entry and the rem-sized utilities are pinned. Pinned by the OS only after the owner bumps its catalog descriptors; not walked on a deployed desktop.

Brief 11 (2026-11-13 to 2026-11-15, `f8084f3` to the closeout): the redesign, "Tools beside the page", on imbatranimOS `5e075a0`'s kit. Docs, Sheets, Slides and PDF have the 40 px app bar, an inspector beside the page and the status band; the other screens take the bars' heights and surfaces. `tools/browser` (Playwright 1.63.0) and `npm run contrast` check it; [DESIGN.md](../../DESIGN.md) records it. Pinned by the OS only after the owner moves the three catalog descriptors; checked in the dev container, not on a deployed desktop.

Brief 14 (2026-11-15, `1741101` and `5ed9e3b`): Slides' Tab and Shift+Tab step through shapes only while the slide canvas has focus, and leave the canvas past the last (or before the first) shape; the canvas is one Tab stop and takes focus when pressed. Elsewhere Tab follows the normal focus order. Slides' focus spec passes in the dev container's desktop. Pinned by the OS only after the owner moves the descriptor.

Brief 15 (2026-11-15 to 2026-11-17, `f2df248` to `39a8fd9`): on a phone the REST client and Git GUI show one pane at a time with a way back, CAD's status toggles move into a More menu and its Layers table takes two lines per layer, and Bookmarks' search takes its own row; desktop layouts are unchanged. The overflow spec's clip check fails a control cut by a box, and passes at 390 and 360 in the dev container's desktop. Pinned by the OS only after the owner moves the three descriptors.

Brief 16 (2026-11-19, `75d037b` and `5ba7f07`): Slides' Delete, Backspace and arrows act only with focus on the slide; PageUp, PageDown, Home and End step slides from anywhere but a control that takes them; Space only presses. CAD's Layers heads have a gap at 1280, the REST client's URL takes its own row on a phone, and Solitaire's win line lost its em dash. The overflow spec passes at 390 and 360 and Slides' focus spec passes in the dev container's desktop. Pinned by the OS only after the owner moves the descriptors.

Brief 18 (2026-11-19, `a0d71c0`): the REST client sidebar no longer scrolls sideways when Tab lands on a long entry; names truncate. Pinned by the OS only after the owner moves the developer descriptor.

Brief 20 (2026-12-01): research only, [ai-tells.md](ai-tells.md) lists what an unslop pass would change in the apps' text and look (16 Change, 7 Owner, 22 Keep in the words; 2 Change, 1 Owner, 9 Keep in the look); the Change rows wait in [the todo](../todos/unslop-the-ui.md) for the owner's go.

Brief 28 (2026-12-22): a TLA+ model of the apps' data store, run by `check:conventions` through house-style 1.11.0's `check-models.mjs`, with a replay of each broken path on the real store; [data-store.md](data-store.md) says what it found. [User flows](../../docs/user-flows.md) has three charts. No product code changed; the fixes are briefs 32 to 34, 32 first. Brief 34: a task that can't be added gives its words back to the line. Brief 31: eighteen unused exports are gone.

Brief 32 (2026-12-22): a new task, list, bookmark or folder gets a random id, so a deleted one's never comes back; ids from before stay. Reaches the OS with its next pin.

Brief 33 (2026-12-22): moving a task and deleting a list are one write each; a stored task has a `listId` when it isn't on its file's own list. Every rule of the store's model holds now. Reaches the OS with its next pin; a tab that is open then must be loaded again.

Brief 35 (2026-12-23): Todo's open list has a "Rename this list" button before "Delete this list". Reaches the OS with its next pin.

Brief 37 (2026-12-23): text typed on a PDF is saved whole. Accents and Romanian, Greek and Cyrillic letters are drawn in text boxes and form fields, long lines wrap, and a box grows until they fit; a letter the font lacks is refused by name ([pdf-typed-text.md](pdf-typed-text.md)). Reaches the OS with its next pin.

Brief 39 (2026-12-23): one long title or address no longer stops a whole bookmarks import. Long names are shortened, an address over 2,048 characters is skipped, and a folder can take more than 500; the notice says what was skipped and shortened. Reaches the OS with its next pin.

Brief 30 (2026-12-24): with a folder inside a repository open, Git GUI's "Compare with HEAD" opens the listed file, and every git call after the first status asks at the repository's top (`lib/repoPath.ts`), so the window lives through a switch to a branch without that folder. Needs the `top` in the OS's status answer (imbatranimOS task 182); an older OS behaves as before. Reaches the OS with its next pin.

Brief 49 (2026-12-24): Excel's newer functions (XLOOKUP, IFS, STDEV.S and 140 more) compute in Sheets and are saved by the names Excel looks for (`engine/functionNames.ts`). Reaches the OS with its next pin.

Brief 43 (2026-12-24): Sheets shows and saves the colours a workbook takes from its theme or from the numbered palette (`engine/palette.ts`); the save writes RGB. Reaches the OS with its next pin.

Brief 44 (2026-12-24): Sheets keeps error values, the look of empty cells and a merged cell's borders. Reaches the OS with its next pin.

Brief 46 (2026-12-25): Sheets keeps a sheet's own default row height, its groups and a very hidden sheet, in the `custom` fields Univer leaves to the app ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 47 (2026-12-25): a formula in a cell with a link opens in Sheets and is saved as a formula. Reaches the OS with its next pin.

Brief 45 (2026-12-25): a CSV number that nobody changed is saved as it was written. Reaches the OS with its next pin.

Brief 40 (2026-12-25): a late git answer never fills another repository's window. Reaches the OS with its next pin.

Brief 42 (2026-12-25): the test helpers refuse a button that can't be pressed. Nothing changes in an app.

Brief 53 (2026-12-25): Git GUI sends a branch name only to the repository whose list it came from, and shows only the picked file's diff. Reaches the OS with its next pin.

Brief 50 (2026-12-25): Sheets computes a file's array formulas and saves them as arrays, with every value ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 51 (2026-12-25): Sheets keeps links through a save ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 54 (2026-12-25): an array with one result keeps it in every cell of its range, in the window and in the file ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 41 (2026-12-25): a stash can be made without a label in Git GUI. Reaches the OS with its next pin.

Brief 48 (2026-12-25): the warning on opening names hidden unused rows in Sheets ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 52 (2026-12-25): the warning on opening names links only when a save would lose one ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 55 (2026-12-27): a sheet's name never stops a workbook from opening or being saved in Sheets ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 56 (2026-12-27): Sheets keeps a workbook's author, title and the other facts about it ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 57 (2026-12-27): the mark beside a closed group stays through a save in Sheets ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 58 (2026-12-27): Sheets keeps a tab's colour, hidden gridlines and the file's zoom ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 59 (2026-12-27): Sheets keeps rotated, raised, lowered and double underlined text ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 60 (2026-12-27): Sheets keeps how a sheet is set up for paper ([sheets-paper.md](sheets-paper.md)). Reaches the OS with its next pin.

Brief 61 (2026-12-27): Sheets keeps the looks of a cell that it can't show ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 62 (2026-12-27): Sheets keeps the style of a whole column or row ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 63 (2026-12-27): Sheets keeps print areas, repeated rows and page breaks ([sheets-paper.md](sheets-paper.md)). Reaches the OS with its next pin.

Brief 64 (2026-12-27): Sheets keeps a sheet's lock and the cells left open in it ([sheets-paper.md](sheets-paper.md)). Reaches the OS with its next pin.

Brief 65 (2026-12-27): the warning on opening names sparklines in Sheets, and says "lose them" for a single plural kind ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Brief 66 (2026-12-27): Git GUI's `recents.json` keeps a repository's `top` beside a folder inside it, and a folder that isn't found is asked for again there, so it opens on a branch that lacks it and stays in the list. Reaches the OS with its next pin.

Brief 67 (2026-12-29): Sheets reads a written "no underline" ([sheets-save.md](sheets-save.md)), and hidden gridlines, headings and ruler and a sheet from right to left said with a word ([sheets-layout.md](sheets-layout.md)). Reaches the OS with its next pin.

Brief 69 (2026-12-30): the open tab of a coloured sheet is dark in the dark theme in Sheets, with its coloured line ([stylesheets.md](stylesheets.md)). Reaches the OS with its next pin.

Brief 68 (2026-12-30): turned text that also wraps opens level and wrapped in Sheets, and a save writes its turn back; upright text stays as it was ([sheets-save.md](sheets-save.md)). Reaches the OS with its next pin.

Open todos are in [todos/](../todos/).

Test files for the walks: [test-files.md](test-files.md).
