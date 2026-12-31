# Log

## [2026-10-21] decision | The repo starts: the office apps leave imbatranimOS

The owner created the repo after a grilling held in the imbatranimOS corpus (its `corpus/wiki/decisions-office-suite.md`). The ArtCraft crafts were not brought into the OS as sandboxed canvases (OS brief 161, superseded). Instead the OS's office apps move here: Docs, Sheets, Slides, PDF (PDF Viewer and norPDF merged) and a new CAD app, in TypeScript with editing in the browser, installed by one suite descriptor in the OS repo, and rendered with the desktop's own React and kit. The crafts stay as the behaviour reference. The calls, from this side, are in [decisions.md](wiki/decisions.md); the vocabulary in [glossary.md](wiki/glossary.md). The owner picked the name after openBureau turned out to be taken.

## [2026-10-21] todo | Corpus bootstrapped; briefs 01–06 filed

The corpus follows the imbatranimOS one (same lint, same rules) with this repo's invariants in [CLAUDE.md](CLAUDE.md): AGPL-3.0, TypeScript only, no WebAssembly in the apps, the shared kit, the crafts as reference, no hosted CI. [craft-reference.md](wiki/craft-reference.md) maps each app to its craft and names the parity documents to read. Six briefs: 01 the scaffold, the kit snapshot, the externals and a smoke app; 02 Docs moved with a parity checklist; 03 CAD, spike-gated, with a library shortlist (DXF read via dxf-parser or dxf-viewer's parser, write via @tarikjabiri/dxf, geometry via @flatten-js/core and clipper2-ts, rbush, our own Canvas 2D renderer) and DWG out of scope because every browser reader needs wasm; 04 Slides editing, spike-gated on saving by patching the package in place (pptxtojson as a reading aid, PptxGenJS for new decks, PPTist as a UX reference); 05 Sheets moved; 06 one PDF app whose first page must be as fast as PDF Viewer's. The OS side is imbatranimOS briefs 162, 163 and 164.

## [2026-10-21] build | Brief 01 done: the scaffold, the OS build and a smoke app

npm workspaces, exact pins, and `npm run build:os`: one Vite library build with an entry per app, shared chunks and workers as files, run as is in the OS's install container (`2c57c37`). React, React DOM and `@imbatranim/ui` become reads from the global the desktop lends; app CSS is Tailwind utilities only against the kit snapshot's tokens. The snapshot was provisional until imbatranimOS brief 163 landed, then pinned to OS `4e233b9` with `kit:sync` (`92fb703`), which also added the descriptor template and its in-step test. The smoke app opened in three windows in the OS dev container, followed the accent and read its file in a worker; in the production image, under the real CSP, the Marketplace pane installed the suite in 28 s with no violation. The stylesheet rules moved to their own page, [stylesheets.md](wiki/stylesheets.md), when architecture.md passed its line cap. Brief 01 carries the outcome.

## [2026-10-22] pause | Resume point for the office-suite run

Paused by the owner mid-run. The owner's calls for the run (2026-10-21): retire each built-in (OS brief 164) on the agent's own parity pass, one commit per app; the agent sources the test files; commit freely, never push. Push order owed by the owner: imbatranim-office, then imbatranimOS, deploy, then install Office from the Marketplace pane.

**Done.** OS briefs 162 (`9394ea6`) and 163 (`5f3f5aa`), each with a corpus commit, version 1.24.0. Office brief 01 (closed out), and on `main` (`141e5aa`) the code for 02 Docs, 03 CAD, 04 Slides, 05 Sheets and 06 PDF, with all five apps in `os/descriptor.template.json`. Docs' parity walk passed 12 lines, Save as is n/a, and "three windows" fails, in the built-in too: SuperDoc 1.45's window-level input bridge steals keystrokes between instances. CAD's in-OS walk passed every acceptance line under the production CSP.

**In flight when paused** (working copies, nothing committed): the SuperDoc multi-window fix (worktree `wt-docsfix`); the in-OS walks of Slides, Sheets and PDF, each in its own production-image container (`walk-slides` 8092, `walk-sheets` 8093, `walk-pdf` 8094, image `imbatranimos:walk-4e233b9`) with fixes in worktrees `wt-walk-<app>`. Worktrees and test files are under the session scratchpad (`/tmp/claude-1000/…/scratchpad/`: `wt/`, `fixtures/MANIFEST.md`, `progress/` walk plans and descriptor entries).

**Next, in order.** Merge the docs fix and any walk fixes into `main`. Close out briefs 02–06 (decision entries for CAD's engine and Slides' save strategy are drafted in `progress/cad-decision.md` and `progress/slides-decision.md`). Then OS brief 164 per app, one commit each: Docs first, which also commits `marketplace/imbatranim-office.json` (the template pinned to the tested office commit); then Slides, Sheets, and the PDF pair. Known for 164: the duplicate "Docs"/"Sheets" labels until each built-in goes; an OS todo to file: activating a window from the taskbar leaves focus on the taskbar button.

## [2026-10-22] build | Briefs 02–06 built; the rest split into four small briefs

All five apps are on `main` and in the descriptor template. **Docs** (02) walked its parity checklist in the OS; "three windows" failed in the built-in too, because SuperDoc's window-level input bridge takes keystrokes from every other instance, and `1ca83c0` fixes it in the suite by marking each instance's active editor surface. **CAD** (03) passed its spike (Canvas 2D at 60 fps on 10,053 lines, so no WebGL) and its in-OS walk: a 10×8 room drawn with typed coordinates, saved and read back by ezdxf and LibreCAD. **Slides** (04) passed its spike: a save patches the package in place, and on three real decks every untouched part came back byte identical. **Sheets** (05) needed two declared allowances for Univer's stylesheet. **PDF** (06) draws its first page in a median 237 ms against PDF Viewer's 492 ms, outside the OS. The calls for CAD's engine and Slides' save strategy are in [decisions.md](wiki/decisions.md).

The in-OS walks of Slides, Sheets and PDF were cut off by a session limit, and a restart wiped the session scratch (test files, walk notes). The owner paused the run to continue brief by brief. Those walks are now 07, 08 and 09; 10 is a bug the Docs walk found in the built-in too. [test-files.md](wiki/test-files.md) records where every test file came from, so they can be fetched again. The resume point above is superseded by this entry.

## [2026-10-23] todo | Briefs 11 and 12 from the two walk todos

11: TRIM and EXTEND rank every
candidate in the pick box and prefer the one whose nearer end is closer to the pick,
so a 0.2-unit stub at a corner wins over the wall; today `pick` keeps only the nearest
and the filter runs after. 12:
one blinking caret with several Docs windows; reading SuperDoc 1.46.3 for an option is
step one, and if there is none it stops and reports. It runs after 10, which owns
`apps/docs/**`.

## [2026-10-27] build | Brief 07 done: Slides walked in the OS

Brief 07 walked Slides in imbatranimOS
`74dfe27`'s production image, with the built-in beside it. Every line passes:
viewer parity, opening from Files, Open With, the Open button and Recent, the
`.ppt` refusal, the full edit round on the three test decks, LibreOffice
conversions with every untouched zip entry byte identical, the conflict
dialog's three answers, Save as, the close guard, New presentation, three
windows, and no CSP violation. The walk found one defect: the notes box dropped
the first key typed after a pause. It is fixed in `8f5b2f6` and was re-walked.
The image was a local build run in a container of its own (port 8092, a
throwaway volume), not the dev profile. The OS can run its brief 165.

## [2026-10-27] build | Brief 08 walked: seven lines pass, a formula-heavy workbook freezes the window; stays in todo

Brief 08 walked Sheets in imbatranimOS
`74dfe27`'s production image, with the built-in beside it. It found two
defects, both in the built-in too, and fixed them in the suite. `e57a4ea`: an
`.xls` opened as an empty grid that a save would write over (ExcelJS loads it
as a workbook with no sheets); the suite now refuses it by name, and refuses
an OLE2 or non-zip file named `.xlsx` from its first bytes. `a4b6134`: every
`.xlsx` save failed ("Value at index 0 does not have a transferable type"),
because the worker put ExcelJS's Buffer in its transfer list; it now hands
back an ArrayBuffer. The built-in Sheets in this image cannot save an
`.xlsx` at all.

After the fixes, seven lines pass. Opening from Files, Open With, the Open
button and Recent works, attributed to `office-sheets`. Fidelity holds:
openpyxl reads back values, formulas, number formats, bold, italic, colours,
fills and both sheets of `fidelity.xlsx` and `styles.xlsx`; the built-in's
round trip could not be compared, since it cannot save. The chart and merge
warnings name the same features as the built-in's. CSV keeps quoted fields,
CRLF, leading zeros and 20-digit numbers as text, drops the BOM, and warns
before a multi-sheet save (both answers walked). The conflict dialog's
three answers, the close guard's three answers and three windows saving
their own files all pass; Save as is n/a, since neither app has one, as in
Docs' brief 02. Univer's styles stay in the window: twelve desktop elements
kept every computed property apart from stacking. New Spreadsheet in Files
opened, saved and read back.

**Fails: the 10 MB line.** The parse runs in `workers/xlsxWorker-*.mjs` and a
values-only 10.2 MB workbook opens with one 323 ms task. A 10.6 MB workbook
with 220,000 row-local formulas blocks the main thread for 5.6 s after the
grid appears (the built-in 4.4 s), and 4.1 s with LibreOffice's cached values.
Univer's formula engine runs on the main thread. Moving it into a worker
(`UniverSheetsCorePreset({ workerURL })`) is a new brief, not a walk fix; the
owner decides whether the freeze, which the built-in shares, holds back OS
brief 166.

Also seen: a running-total formula on every row (`=SUM(C$2:Cn)`) hung the tab
for minutes in the suite. `[redi]` "loaded more than once" console errors
appeared in pages where the built-in Sheets had also loaded; a freshly loaded
page with two suite windows logged nothing. The lossy warning reads "lose
it" for "charts", in both apps. test-files.md names `47813-real-chart.xlsx`,
which POI does not have; the walk used `47813.xlsx` and `WithChart.xlsx`.

## [2026-10-28] build | Brief 09 walked: nine lines pass, the timing gate fails; stays in todo

Brief 09 walked PDF in imbatranimOS
`74dfe27`'s production image beside PDF Viewer and norPDF. **The timing gate
fails.** From the Open With click to ink on the 36-page NIST file, a fresh
browser per run, 7 runs each, alternating: PDF Viewer 513, 518, 521, 534, 534,
542, 720 ms (median 534); the suite 550, 567, 571, 574, 606, 607, 608 (median
574). Before `8880663` the medians were 518 and 571. That fix starts pdf.js and
its worker while the file downloads, as `warmUpPdfjs` intended; nothing called
it before. The rest of the gap comes before the download: the suite's `app.mjs`
and ten shared chunks load from the marketplace route after the window mounts
(about 70 ms, past Chrome's six connections), while PDF Viewer's chunk loads
when the window opens. Closing it is an OS change (start a kit app's import
when its window opens) or a build change (fewer first-path chunks), neither in
this brief's files. The numbers are in [pdf.md](wiki/pdf.md).

The other nine lines pass. Zoom steps by 25% as PDF Viewer's; paging and the
keyboard work (PDF Viewer has no keys). Outline, thumbnails and search (31
matches, previous and next wrap) work; Enter in the search box restarts at the
first match, as in norPDF. All nine annotate tools saved, showed after a
reopen, and a second save added only the new one. Organise reordered, rotated,
deleted, inserted a blank page and extracted two pages (pypdf agrees). A drawn
stamp and a typed signature in the field saved and render in poppler.
`Ctrl+S` on an untouched file left its checksum and mtime alone. Files, Open
With, recents (`office-pdf`), the dirty mark, the conflict dialog's three
answers, the close guard's three answers and three windows saving their own
files all pass. The Open button uses the OS's dialog. The worker loads as
`workers/pdf.worker-*.mjs`, and no CSP violation or console error came up.

**Fixed.** `184a761`: the W-9's one-letter field took "Walk LLC" and Save failed
("Attempted to set text with length=8 for TextField with maxLength=1"). Fields
now report their `/MaxLen`, `Forms.set` refuses longer values and the input
stops at the limit. The re-walk saved the W-9 with both prefilled fields intact.

Briefs 10 and 11 were not started: the owner paused the run on 2026-10-28.

## [2026-10-28] decision | Briefs 08 and 09's failures don't hold back OS 166 and 167

The owner answered both walks' questions. The formula freeze (a 10 MB workbook
with 220,000 formulas, which the built-in shares) and PDF's first page 40 ms
behind PDF Viewer do not hold back retiring the built-ins: OS 166 and 167 can
run. Each fix is its own brief: here, Univer's formula engine in a worker; in
imbatranimOS, the OS starting a kit app's import when its window opens, which
helps every kit app. Briefs 08 and 09 move to done at the next run.

## [2026-10-28] decision | CAD opens DWG through a suite server

The owner works with DWG files and wants CAD to open them. No browser reader
exists without WebAssembly, which the desktop's CSP forbids, so a suite server
converts DWG to DXF with LibreDWG. It is the suite's first server, which also
answers the "first server" question. The brief starts with how LibreDWG can run
under the TypeScript-only, no-compiler invariants; to be written.

## [2026-10-28] todo | Brief 14: CAD opens DWG through the suite's first server

Brief 14 starts with
a spike: LibreDWG compiled to WebAssembly from npm, run in Node on a new
`server/` workspace, which needs no compiler and keeps wasm out of the browser.
If that fails it stops for the owner rather than change the OS image. CAD then
opens a `.dwg` as DXF and never saves over it: Save becomes Save as `.dxf`.

## [2026-10-28] build | Briefs 08 and 09 closed: moved to done, the owner's answers recorded

Brief 08 and
brief 09 move to `done/` with an
outcome note each. Their walks stand as logged on 2026-10-27 and 2026-10-28.
The owner cleared both: Sheets' formula freeze became
brief 13, and PDF's 40 ms
first-page gap became imbatranimOS brief 182. The OS can run briefs 166 and
167. A brief run starts on 10, 11, 12, 13 and 14, one at a time.

## [2026-10-28] build | Brief 10 done: a word typed into Docs' find box stays there

Brief 10: SuperDoc's
`goToSearchResult` focuses the editor before selecting a match, so every key
after the first went into the document. `d5f0631` hands focus back in the
same task and marks the find bar `data-editor-ui-surface`, without which
SuperDoc's overlay stops painting the selected match once the box has focus.
Walked in imbatranimOS `31a248c`'s production image (Docker Desktop came back
mid-run): "hello" typed key by key stayed in the box, 31 matches, Enter and
Shift+Enter stepped and wrapped with focus kept, the document text unchanged
and not dirty, no CSP violation or console error. The marker extends brief
12's symptom: a focused find bar keeps every Docs window's caret painted.

## [2026-10-28] build | Brief 11 done: TRIM picks the short stub at a corner

Brief 11: `2c1d254`. The
`entity` prompt now weighs every object in the pick box. It passes over what
its filter refuses, so a pick beside a point takes the curve, and an optional
`prefer` breaks near-ties (1.5 px). TRIM and EXTEND prefer the nearer end, so
the eight stubs of the offset room trim from a pick 2 px from the corner with
the wall nearer, at 30, 50 and 65 px per unit. A pick in a wall's middle
still trims the wall. Limit: a pick on a stub's outer side at 30 px per unit
ties with the parallel wall's end, and the nearest wins. The first PDF test
timed out at 5 s twice in full runs on a loaded machine and passed alone.

## [2026-10-28] build | Brief 12 done by its step 3: SuperDoc has no caret option

Brief 12: in
SuperDoc 1.46.3, `PresentationEditor#updateSelection` keeps the body caret
whenever the page's focused element is inside any `[data-editor-ui-surface]`.
`#updateHeaderFooterSelection` paints the header and footer caret with no
focus test at all. No option, method or exported registry controls either;
`setDocumentMode('viewing')` clears the layer only as part of a read-only
mode switch. Nothing in `apps/docs` changed, and the choice (CSS rule,
upstream issue, or live with it) goes to the owner. Three windows walked in
imbatranimOS `31a248c`'s production image: body typing, header typing and
brief 10's find box all went to the focused window. Only the focused window
painted a body caret, but every window with a header session open painted
its caret.

## [2026-10-28] build | Brief 13 built: Sheets' formulas in a worker; one line fails narrowly, stays in todo

Brief 13: `f4b26e3`
starts `formulaWorker.ts` as a module worker and hands it to
`UniverSheetsCorePreset({ workerURL })`. The worker runs
`UniverSheetsCoreWorkerPreset`, and a save waits for
`onCalculationResultApplied`. In imbatranimOS `31a248c`'s production image,
the 220,000-formula workbook's 6.8 s freeze after the grid is gone. One
210–285 ms task is left (8 runs): Univer's main-thread scan for formulas
without a value. The values workbook stays under 130 ms. Formulas recompute
after an edit, a save 100 ms after an edit wrote the new values, opening
does not dirty, and no CSP violation or console error came up. A scratch
build with `CalculationMode.FORCED` had no task over 63 ms, at the price of
the file's cached values; the owner decides. Found on the way: formulas past
row 1000 compute `#NAME?` (no `rowCount` in the xlsx mapping), before this
brief too (todo).
The owner paused the run here; brief 14 was not started.

## [2026-10-28] decision | Brief 13 accepted and closed, Docs' caret lived with, the row-1000 bug becomes brief 15

The owner answered the two questions left by briefs 12 and 13. The 210–285 ms
main-thread task after the grid that Univer's formula scan leaves in
brief 13 is accepted; the
brief moves to done, with no switch to `CalculationMode.FORCED` and no upstream
report. Docs' caret in several windows (brief 12: SuperDoc has no option) is
lived with; the todo closes
as a known gap for header and footer editing. The row-1000 bug becomes
brief 15: the xlsx and CSV
mappings set `rowCount` from the data, and brief 13's 220,000-formula workbook
is re-measured in the OS once its formulas compute. Brief 13's numbers were
taken while about 95% of them errored; a freeze over 1 s at low load becomes a
todo for the owner, and brief 13 stays closed. The run goes on with 15, then 14.

## [2026-10-28] build | Brief 15 done: formulas past row 1000 compute; the big workbook's first real calculation is a todo

Brief 15: `028f5ca` sizes
each sheet to its data and to every cell a formula points at (Univer's 1,000
× 20 as the floor, Excel's grid as the ceiling), so `=A1001*2` computes
instead of `#NAME?`. A headless Univer in the tests shows it, with a control
that still errs without the sizes. In imbatranimOS `31a248c`'s production
image, `calc-small.xlsx` saved B1001 to B2000 right, and `big-formulas.xlsx`
saved all 220,000 values right once its first calculation ended, 4.6–5.3
minutes after the grid at load 20–40. In brief 13's 30 s window the task
after the grid is 287–1,305 ms over 8 runs at load 12–26 (no run found the
load under 6), the same scan over 22 times the rows. Watched to the end of
the calculation, the main thread froze 1–4 s in bursts while the results
landed (RPC deserialization, writing values, GC, a redraw), and a save during
it wrote no cached values: a
todo for the owner (brief 03 since 2026-11-03).
Brief 13 stays closed.

## [2026-10-28] build | Brief 14 done: CAD opens DWG through the suite's first server; service or static is the owner's

Brief 14: the spike
passed. `@mlightcad/libredwg-web` 0.8.2, LibreDWG as WebAssembly, runs in Node
with no compiler and writes DXF from R2000, R2007 and R2018 samples in
0.4–0.85 s, which CAD's reader opens whole. The new `server/` (Fastify, run
from source) takes the DWG over a `/dwg-to-dxf` WebSocket, because the
desktop proxies a service app's HTTP for GET and HEAD only, and converts in a
child process per file. In imbatranimOS `31a248c`'s production image the
three opened in CAD with their layers and geometry. Save wrote a `.dxf`
beside the `.dwg`, whose checksum never changed. With the server killed for
good, an open CAD window said so and still opened a DXF; no CSP violation,
and no wasm in `dist/os`. The cost: the OS leases a descriptor's server for
every Office window, so the first one took 2.7–5.0 s instead of 1.0–1.15 s,
and a server that cannot start crashes every Office window. Keep `service`
or ship `static` is the owner's call ([open-questions.md](wiki/open-questions.md));
the OS fixes are in two todos. The machine restarted mid-walk, and the walk
was redone. After it, the owner ruled out heavy tests for the rest of the run.

## [2026-10-31] maintenance | README rewritten with screenshots of all five apps, and a docs/ folder

The README still said nothing was built. It now follows the readme-docs standard: the five apps as
outcomes, a hero of Docs and four screenshots taken in a local imbatranimOS with the suite installed
from a `file://` checkout at `440c510`, how a window gets from the catalog to an app, the checks to
run, and the layout. `docs/` is new: `getting-started.md`, and `images/` with `shots.md` and
`demo-docs.py`, which writes the made-up documents the images show. Checked: `npm ci`, `npm test`
(52 files, 537 passed, 3 skipped), `npm run typecheck`, `npm run lint` (no errors) and
`npm run build:os` pass; every relative link resolves. Found on the way: the OS's Marketplace build
passes only `PATH`, `LANG`, `LC_ALL` and `TZ` to npm, so behind a TLS-inspecting proxy the install
needs `cafile=` in the Node prefix's global npmrc; that is in the getting-started page.

## [2026-11-02] maintenance | Briefs reset

Part of an estate-wide reset. The fifteen briefs in `briefs/done/` are folded
into the wiki and deleted, with the three todos whose work is done or settled
(the CAD trim pick, formulas past row 1000, Docs' caret); brief numbering
restarts at 01. The old briefs read like the grilling that fed the first
corpus. The last commit that held them is `3c6f2dd`: read one with
`git show 3c6f2dd:corpus/briefs/done/14-cad-opens-dwg-through-a-suite-server.md`.
Brief numbers in the entries above refer to that set, and "OS brief NN" to
imbatranimOS's own, which that repo is resetting too.

New pages: [docs-app.md](wiki/docs-app.md) (several windows, find as you type,
the caret SuperDoc paints) and [sheets-app.md](wiki/sheets-app.md) (the xlsx
worker, formulas in a worker, sheet sizing, the big first calculation). The
other pages cite dates instead of brief numbers, OS ones included;
[decisions.md](wiki/decisions.md) now holds the service descriptor's measured
cost. [status.md](wiki/status.md) is a per-app snapshot and records that
imbatranimOS retired its built-ins on 2026-10-28 and pins this repo at
`909c321`, before the row-1000 fix and DWG.


## [2026-11-03] kit | Synced to imbatranimOS 5a31e37, the two themes

The vendored kit is now imbatranimOS's `packages/ui/src` at `5a31e37`, which carries the desktop's
two themes (Apricot by default, Classic kept): the UI font follows the theme, `primary-container`
is the soft accent, six radius tokens, shadow variables, a `selected` Button variant and the accent
focus ring. `e608d49`. CAD's overlay tooltip read Space Grotesk literally and now draws with the
resolved `--font-ui` (`5b83c20`). The office's own hand-built controls were not given the OS's
Apricot pass (rounding, soft selection); they keep their square shapes inside Apricot until an
office brief does that. The OS's Marketplace pin moves to this repo's head; it installs only after
the owner pushes.

## [2026-11-03] decision | The suite ships static; the OS pin moves to this head

The owner chose static over `service` (the open question since 2026-10-28): the OS starts a
descriptor's server for every window, which slowed the first Office window to 2.7-5.0 s and could
break all of them. The descriptor template is static again with CAD on DXF only, and CAD's Open
dialog offers `.dwg` only with a server (`aad4025`); recorded in
[decisions.md](wiki/decisions.md). imbatranimOS's catalog moves its pin to this repo's head, which
also brings it the row-1000 fix and the kit synced to the OS's themes. The invariant in CLAUDE.md
now names the two themes instead of "black and white, no border radius".


## [2026-11-03] todo | Briefs 01-03 from the three open todos

In an estate-wide grill with the owner. The two OS-side todos each became a pair: imbatranimOS's
brief 28 adds `startIn` to the file dialogs and this repo's brief 01 makes every Save as open
where its file is; imbatranimOS's brief 29 lets a kit app ask for its server on demand (recorded
in that repo's `decisions-marketplace-suites.md`), and brief 02 has CAD ask on its first DWG and
turns DWG opening back on. Brief 03 makes a save wait for Sheets' first calculation, fixes the
formula bar's raw locale key, and takes a time-boxed look at Univer's settings for the freezes,
with an upstream report only if there are none. The three todos are deleted;
[status.md](wiki/status.md) lists the briefs.

## [2026-11-05] brief | 01 done: Save as opens where the file is

The kit is synced to imbatranimOS `3dd0a8d` (`5a55a10`): `startIn` on the file dialogs and
`system.server.request()`. Slides' and CAD's Save as pass the open file's folder as `startIn`
(`folderOf` in the shared package); a new document keeps the dialog's old start. Docs, Sheets and
PDF save in place and have no Save as. CAD's DWG save is now that dialog in the DWG's folder with
`<name>.dxf` suggested, and its own replace confirmation is gone (`70d04f1`). Walked in the OS dev
container: CAD's Save as in `Drawings/2026`, the DWG's save in `Drawings`, Slides' in `Decks`.

## [2026-11-05] brief | 02 done: CAD asks for its server on its first DWG

The descriptor template is a `service` with the DWG server again, and CAD `opens` `.dwg`
(`76181e2`). CAD asks through `system.server.request()` on a window's first DWG, shows "Starting the
DWG converter…", keeps the address, and says in its own sentence why when the server doesn't start;
a DXF never asks and `host.server` is no longer read. This replaces the 2026-11-03 "ships static"
decision ([decisions.md](wiki/decisions.md)). Walked in the OS: Sheets opened in about 0.3 s with the
server stopped, and the first DWG started it, converted and opened in 1.7 s. The OS's catalog entry
has to move to the service template and this head before the OS gets any of it.

## [2026-11-05] brief | 03 done: a save during Sheets' first calculation writes whole values

Univer's latest-result wait counts a stopped calculation as finished, and an edit during the first
calculation stops it and restarts it with the edit added, so a save resolved in the gap.
`engine/firstCalculation.ts` tracks the first calculation (first start after a load to the first end
that isn't a stop); a save waits for it, up to 15 minutes, and the toolbar says so. The formula
bar's progress keys had no strings in any 0.25.1 locale; en-US now has five (`7950024`). The look
found no Univer setting that spaces out results (each run's results are one message), so the
upstream report's text is in the outcome. Checked in the OS with a 30,000-formula workbook: an edit
and Ctrl+S two seconds into a 19 s calculation waited and saved every cached value.

## [2026-11-05] os | imbatranimOS pins `1b4394f`

The OS's catalog entry is now this repo's descriptor template at `1b4394f` (OS commit `eb12677`), the
service template with DWG back, after briefs 01-03. Push this repo before the OS.

## [2026-11-06] briefs | 04 and 05: WebAssembly in the apps

imbatranimOS researched turning this repo into imbatranim-apps, the home of
every app that can be installed on the OS. The owner approved the plan on
2026-11-06 (imbatranimOS `corpus/wiki/research-imbatranim-apps.md`; the
rename is its brief 50, with Office kept as the descriptor id
`imbatranim-office`). One of the plan's three kinds of app is a kit UI over a
WASM engine from an npm package, which the desktop's CSP refused until
imbatranimOS brief 53. Two briefs follow from it here:
- **04, CAD reads DWG in the tab.** The server only converts DWG, so if the
  phone can carry LibreDWG in a worker, the descriptor goes back to `static`
  and `server/` goes. It also rewrites the "No WebAssembly in the apps"
  invariant to "WASM only from an npm package, pinned, never compiled here or
  committed".
- **05, PDF decodes JPEG2000 and JBIG2.** It ships pdf.js's `openjpeg`,
  `jbig2` and `qcms` wasm, never `quickjs-eval`.

## [2026-11-06] backlog | 04 and 05 become todos

The owner asked for the imbatranim-apps work to be grilled when it starts
and kept in the backlog until then. Briefs 04 and 05 became the todos
`cad-reads-dwg-in-the-tab` and `pdf-decodes-jpeg2000-and-jbig2-images`, with
their open questions first and the draft brief after. The briefs moved to
`briefs/superseded/` with a note, so the numbers 04 and 05 stay unused; the
next brief is 06.

## [2026-11-06] grill | DWG stays on the server

In imbatranimOS's grill on the imbatranim-apps backlog, the owner chose to
keep DWG conversion on the suite's server, so the todo
`cad-reads-dwg-in-the-tab` is dropped. The change to the "No WebAssembly in
the apps" invariant moves to `pdf-decodes-jpeg2000-and-jbig2-images`. The
owner confirmed WebAssembly is still worth allowing for it.

## [2026-11-06] briefs | Brief 06: PDF decodes JPEG2000 and JBIG2

The PDF todo was grilled and promoted with imbatranimOS's briefs 63-76. It
waits for imbatranimOS brief 67 (WebAssembly with threads). Board ticket
imbatranim-office-06 is in To Do.


## [2026-11-06] rename | imbatranim-office becomes imbatranim-apps

Words only (imbatranimOS brief 63): README, docs, corpus and the root package
name (`@imbatranim-apps/root`). Kept: the descriptor id `imbatranim-office`,
the `office-` app ids, the `@imbatranim-office/*` workspace packages, history.
The local folder is now imbatranim-apps. The GitHub rename is the owner's.
brief-board picks up the project name at the next sync.


## [2026-11-06] build | Brief 06: PDF decodes JPEG2000 and JBIG2

Built in 5ead116. `pdfjs-wasm/` in the build holds `openjpeg.wasm`,
`jbig2.wasm`, `qcms_bg.wasm` and six licence files (468,362 bytes in all;
`dist/os` is 33.27 MB); a build plugin gives the app their directory as
`virtual:pdfjs-wasm-dir`, and the reader and the engine pass it as `wasmUrl`.
Two generated fixtures (`apps/pdf/fixtures/`) render in Node with pixel checks.
The "No WebAssembly" invariant became "WebAssembly only from an npm package"
([decisions](wiki/decisions.md)). Ticket imbatranim-office-06 is in Ready for
test: the walk in the OS waits on imbatranimOS brief 67.


## [2026-11-09] build | Accessories, the third group: Todo and Bookmarks

For imbatranimOS brief 75. `a8c87f7` moves the kit snapshot to the OS's
`98e41ff` (kit 1.6.0: `system.data`, the hook types, a command source's
`ctx.data`) and gives the fake system an in-memory `data`. `1a04603` adds
`accessories/`: the two apps with the OS's code, their modules' rules as pure
functions over files in their own folders, and a small store in place of
react-query, which the desktop doesn't lend. `ebc2be6` keeps both of two
tasks two tabs gave one id. The OS pins `ebc2be6`. Not pushed: push this
repo before the OS.

## [2026-11-09] fix | Accessories: the review's fixes

`59761f1` moves the kit snapshot to imbatranimOS `1b744e4` (kit 1.7.0, a
versioned `system.data.remove`). `a5f3d0e`: the store removes only the
version it read, a task renumbered on read is written back at once, a file
that isn't JSON is named, and Bookmarks' palette source reads its file once
per five seconds. The OS pins `a5f3d0e`.

## [2026-11-09] build | Developer, the fourth group: Git GUI and the REST API Client

For imbatranimOS brief 76. `8a1e811` moves the data store from
`accessories/shared/src` to `packages/shared/src`, for every group, with
`inFolder` to keep a store in another of the app's folders. `4ef5f5a` adds
`developer/`: the two apps with the OS's code. Git GUI's recent
repositories are `recents.json` in its state folder (the OS writes it once
from its old table), and each repository it opens is also one of its OS
recents, a folder, which is what gives a new window it again (owner,
2026-11-09); a repository the OS opens it with, from Start or the palette,
opens. Both ask for `fs`, `http`, `intents` and `notify`. The OS pins
`4ef5f5a`. Not pushed: push this repo before the OS.

## [2026-11-10] briefs | 07-11: Base UI 1.9.0, the house style, Base UI by the conventions, the server, a redesign

Written from the owner's estate calls of 2026-11-09 and 2026-11-10; none built.
07 bumps Base UI through `kit:sync` at imbatranimOS brief 85's commit. 08 is the
harness: Prettier at width 120 with the quote and semicolon move (355 files,
about 29,600 lines), the typed lint rules, `check` and `check:fast`, the
vendored `house-style`, `.claude/rules/` and a root `CLAUDE.md`. 09 audits the
apps' use of the kit against the base-ui rules and swaps hand-built widgets
for the kit components that imbatranimOS brief 87 adds. 10 puts the DWG server
in the code structure, with the entry renamed `server.ts` (the descriptor's
command changes with it). 11 is the Hallmark redesign on the estate board, after
imbatranimOS brief 88. No Tailwind migration brief: every app is already
utilities-only on the kit's tokens. Findings, with commands, are in each brief.

## [2026-11-10] done | Brief 07: Base UI 1.9.0, through kit:sync

[Brief 07](briefs/done/07-base-ui-1-9-0-through-kit-sync.md) built in `40450da`.
`kit:sync` at imbatranimOS `dcdb648` moved one pin, `@base-ui/react` 1.6.0 to
1.9.0, and `COMMIT`; the vendored kit source is unchanged. Typecheck, lint,
`kit:sync --check` and the four `build:os` runs pass. The desktop walk is not
done.

## [2026-11-11] done | Brief 08: the house style and the quality harness

[Brief 08](briefs/done/08-the-house-style-harness.md) built in eight commits,
`faeb45c` to `9aa73e7`. `vendor/house-style/` 1.0.0 and the pins; tsconfig
`isolatedModules` and `noImplicitOverride` and a project for the CAD harness;
`.prettierrc` became `prettier.config.js` (width 120, double quotes,
semicolons, the Tailwind plugin kept); the reformat `8fbe7dd` touched 320
files, with an esbuild bundle compare that found two JSX text joins in the
REST client and a byte-identical build of every group otherwise; ESLint on the
house config with the typed rules; the gate (`check`, `check:fast`,
`check:conventions` with knip, dependency-cruiser and the Base UI checker
strict, the structure checker `--warn-only`); `.claude/rules/` and a root
`CLAUDE.md`. The five `console` calls each stay behind a one-line allowance:
Docs `console.info` of a docx repair (a deliberate trace its comment explains;
the owner may prefer it gone), SuperDoc's `onException` warn (no UI for it),
PDF's two `console.error` calls (the failed page and text layer keep the error
object) and Slides' `console.error` beside its notification. `corpus/CLAUDE.md`
no longer says Win7-classic (stale against the owner's 2026-11-06 call) and
sends the hard rules and brief-board to the root file.

## [2026-11-12] done | Brief 09: Base UI by the conventions

[Brief 09](briefs/done/09-base-ui-by-the-conventions.md) built in `cb60886` to
`46e9471`. `kit:sync` at imbatranimOS `ea84fac` (no pin moved; `SHARED_KIT_VERSION`
1). The 13 `aria-pressed` buttons became `Toggle` (Docs find, CAD status bar and
toolbar, Slides toolbar, PDF side-panel button, Todo select, due and importance,
Git side by side, REST file/text) or `RadioGroup` (PDF tools, colours, widths and
fit modes; Todo's "Move to" row is an unguarded `ToggleGroup`); the PDF side panel
and the signature pad use `Tabs`; Todo's sort is the kit `Select`; five native
checkboxes and the CAD current-layer radio use `Checkbox` and `Radio`; four form
dialogs (and the curl dialog in import mode) set `disablePointerDismissal`. The 216
`text-[Npx]` classes took the named sizes, the four rem-sized sites were pinned,
the Presenter took `z-dialog`, and the CAD dev page's 13 px moved to `body`.
`check-base-ui` ran strict with 0 findings before and after; exceptions are in
`tools/conventions.json`. Screenshots (Apricot light and Classic dark, 1280 and
390) show the same layouts; two looks changed (below).

## [2026-11-12] done | Brief 10: the server in the house code structure

[Brief 10](briefs/done/10-the-server-in-the-code-structure.md) built in `707e300` to
`61024e7`. `server/src` is `server.ts` (listens, `close-with-grace`), `config.ts`
(`PORT`, `HOST`, `LOG_LEVEL`, zod; `PORT=abc` stops the start naming `PORT`), `app.ts`
(registers), `plugins/errors.ts` and `plugins/websocket.ts`, `features/health` (typed with
the zod provider) and `features/dwg` (the WebSocket route and the converter), and
`testing/buildTestApp.ts`. `/health` is byte for byte what it was. A held WebSocket
closes with 1001 on SIGTERM and the process exits 0 in about a second. The entry
rename changed the descriptor template's `command`, `server/package.json`'s `main` and
`osBuild.test.ts`; imbatranimOS's catalog copy (`marketplace/imbatranim-office.json`)
carries its own copy of the command and needs it changed with the next re-pin. The
structure gate is strict and `n/no-process-env` an error. Todo: kill the converter
child on close.

## [2026-11-13] decision | Brief 11: the redesign direction approved

The owner approved the redesign direction "Tools beside the page" on the estate
redesign board, with every question on the board standing as proposed: the
direction itself (B, over the runner-up "One bar for four"), a window that opens
maximized above the taskbar on a phone with groups in the kit's bottom sheet, and
`Slide 1 of 6` with PDF's Save at the left and its `PDF` label gone.

## [2026-11-13] progress | Brief 11 paused, Docs, Sheets and Slides built

[Brief 11](briefs/done/11-a-redesign-with-hallmark-on-the-estate-board.md) paused
for the night after its approval (`f8084f3`), the kit sync to imbatranimOS
`5e075a0` (`df970a6`), the token commit (`9627921`, Slides' fixed selection
frame) and three screens: Docs (`bb242c1`), Sheets (`bfde28e`) and Slides
(`d0e87b3`). `npm run check` passed after each. Found while building: Univer
0.25.1's own dark mode repaints its ribbon, bars and grid (its marker is
`univer-dark` on the document root); SuperDoc 1.46.3 reads `--sd-ui-*` for its
toolbar, now set from the desktop's tokens; on a 390 px phone SuperDoc's
fit-width shows the sheet at 48% (the comp drew 44% with gutters); Univer
folds its ribbon into its own ⋮ at 390, so no edge fade was added.

Left, in order:

- **PDF**, half written outside git (the build folder's
  `brief-11-wip-2026-11-13.patch` holds it): the bar buttons at 32/44 px with
  the soft pressed look, the app bar (side panel toggle, Open PDF, Save at the
  left, Export a copy, `Search document…`, format toggle) with a status band
  (`Page [1] of 15`, true zoom, both fit modes), and the annotate toolbar as
  the panel's content. Still to do: `Pdf.tsx`'s layout (the 56 px strip,
  the 232 px panel from a 1100 px window, a popover below, the phone's bottom
  bar of Pages, Annotate, Sign and Organize in the kit's bottom sheet, Fit
  width and Fit page in More), the 200 px side panel with its tabs named in
  full, thumbnails with Solway numerals and an outline, the reader's 16 px
  side padding on `bg-desk`, the empty state, and the PDF tests.
- **Undrawn screens:** CAD (toolbar to the app bar's height, status bar to the
  status band's, layer dialog), Todo, Bookmarks and its move dialog, Git GUI,
  the REST API Client and its dialogs, the Presenter and PDF's outline, forms,
  signature and organize views. Docs' find bar is done.
- **Browser checks:** the patch holds `tools/browser/` (the Playwright config,
  the desktop helpers, the sign-in setup and teardown, two probe specs),
  `@playwright/test` at `1.63.0`, and the ESLint `defaultExports` entry for the
  setup files; knip needs `tools/browser` as an entry. Specs to write: focus
  ring, reduced motion, the 390 and 360 overflow, the theme switch, the shots
  with twin diffs and ruling 8's measurements.
- **The contrast script** (it must also measure PDF's selection outline on
  white, which `9627921`'s message states at 3:1 or more from a hand
  calculation), `DESIGN.md`, the decisions entry, `stylesheets.md`,
  `status.md`, and the outcome note. Knip warns that `GroupTools` in Slides'
  `Inspector.tsx` needn't be exported.
- **The desktop loop** that worked: copy the working tree into a scratch clone
  named `apps`, commit there, pipe it into the container's
  `/home/imbatranim/fixtures`, point the three descriptors at that commit, and
  install each group through the marketplace (about 35 s for Office).

## [2026-11-15] progress | Brief 11 paused again, PDF and most undrawn screens built

[Brief 11](briefs/done/11-a-redesign-with-hallmark-on-the-estate-board.md)
paused for the night (owner) after the resume. Built since the 2026-11-13
entry, `npm run check` exiting 0 before each commit: the browser checks'
infra (`2452124`: `tools/browser`, `@playwright/test` 1.63.0, the ESLint
and knip entries), `GroupTools` unexported (`56a4932`), PDF (`c0ece1f`),
CAD (`a28c9d5`), Todo (`5f9f82d`), Bookmarks (`6b36983`), Git GUI
(`93f9f66`), the REST API Client (`63c3943`) and the Presenter's Exit
button (`e305b5a`). PDF was checked in the dev container at 1280 and
390, Apricot light and dark: the page reads 92% (the fontconfig guide on
the host has 17 pages, not the board's 15). The first test in
`apps/pdf/src/App.test.tsx` timed out under load in about half of the
full runs and passed alone and on a rerun each time.

The desktop loop: a scratch clone named `apps` in the build folder's
`scratch-apps11/`, piped into the container's `/home/imbatranim/fixtures`;
`scratch-apps11/descriptors.sh <full commit>` writes and copies the three
descriptors; `scratch-apps11/mkt.sh imbatranim-office accessories
developer` (the dev password from the environment) installs them through
the marketplace API that Settings → Marketplace calls. The OS tar sync
runs as root first. The fontconfig guide was copied in as
`/home/imbatranim/walk/fontconfig-user.pdf` from the host's fontconfig
docs; the container's home had no PDF.

Left, in order:

- **PDF's sub-views:** the organize view's bar to the app bar's height
  and surface, its page field and the forms panel's fields with the
  accent ring (they use `focus:border-primary` and no ring), the
  outline's `text-tiny` page numbers to `text-label`. The signature
  dialog is the kit's. One commit.
- **Desktop shots of the undrawn screens** (CAD, Todo, Bookmarks, Git
  GUI, REST API Client, Presenter): pull the scratch clone, pipe it in,
  run `descriptors.sh` with the new commit, Update the three groups, and
  look at each at 1280 and 390.
- **Browser specs** in `tools/browser`, one screens table that focus,
  reduced motion, overflow and theme loop over: the focus ring (list
  SuperDoc's and Univer's stops, don't assert them), `reducedMotion:
  "reduce"` with `document.getAnimations()` empty, the 390 and 360
  overflow with each window maximized, the Light / Dark / System switch,
  and the shots in the four looks with twin diffs. Drop or fold
  `dom.spec.ts` and `probe.spec.ts` once the specs replace them. Run by
  hand: `DESKTOP_URL=http://localhost:5173 OS_E2E_PASSWORD=… npx
  playwright test -c tools/browser --workers=2`.
- **Ruling 8's measurements** at 1280 (958 px window), 1024, 768, 390
  and 360: the slide idle and open, the PDF page and its readout, Docs'
  page and readout, the thumbnails.
- **The contrast script** in `tools/`: each app's built `app.css` and the
  kit's token file, every text and icon pair in the four looks, PDF's
  selection outline on white, Slides' fixed `#a04b23` frame on a white
  slide at 3:1, the desk pairs in dark, the REST client's status colours
  on `surface-container`.
- `DESIGN.md` from what shipped, the 2026-11-13 decisions entry ("The
  apps' layout: tools beside the page"), `stylesheets.md`, `status.md`,
  the outcome note, the end move (`done`, with the owner step moving the
  OS's three catalog descriptors to this repo's last commit and
  `node cli.ts imbatranim-os server` from the vps-deploy checkout), and
  the closeout commit.

## [2026-11-15] done | Brief 11: the redesign, tools beside the page

[Brief 11](briefs/done/11-a-redesign-with-hallmark-on-the-estate-board.md)
is built, local on `main` and not pushed. The second resume finished it.
PDF's sub-views went on the app bar's surface (`3a5e8d4`), and the apps'
own strings lost their em dashes (`15441e5`). `tools/browser` gained one
screens table and the specs that loop over it: focus, reduced motion, the
phone fit, the theme switch, the shots and the measurements. The desktop
runs found rings missing where the kit draws none and fixed them, from
`14b0192` to `1218836`. Two more fixes followed: a soft-fill ring for
Classic (`098849f`), and the flaky PDF test, warmed and waiting on a
condition (`0274d13`). `npm run contrast -- <imbatranimOS checkout>` holds
every colour pair in the four looks. `DESIGN.md` records what shipped,
[wiki/apps-layout.md](wiki/apps-layout.md) holds the owner's 2026-11-13
call, and `stylesheets.md` lists the utilities it relies on. Concerns for
imbatranimOS are in the outcome note:

- the kit's ghost Button, bare Input and ScrollArea draw no ring;
- motion that isn't gated;
- Classic dark's crimson gap.

The owner has a board question about Slides taking Tab window-wide.

The owner step moves imbatranimOS's four catalog descriptors
(`imbatranim-office`, `accessories`, `developer`, and `games`, which changed
since their common pin `e479048`) to this repo's last commit, then runs
`node cli.ts imbatranim-os server` from the vps-deploy checkout. After the
audit, CAD's test covers the Units list too and the sidebar spec deletes its
own entry.

## [2026-11-15] done | Brief 12: the converter child dies with the server

`createConverter` got a `close()` (SIGTERM, SIGKILL after 1 s; the running conversion, the queue and later calls answer `failed`), called from an `onClose` hook in `app.ts`. Before, a conversion in flight outlived the server by up to its 60 s limit. Built in `59afb9c`; see [the brief](briefs/done/12-kill-the-converter-child-on-close.md).

## [2026-11-15] done | Brief 13: the PDF engine's error messages lose their em dash

Six engine error messages now put the detail after a colon (`errors.ts` x4, `forms.ts` x2); a new `errors.test.ts` pins them. No other engine message string held a dash. Built in `404a78e`; see [the brief](briefs/done/13-pdf-engine-errors-lose-their-em-dash.md).

## [2026-11-15] done | Brief 14: Slides' Tab cycles shapes only on the slide

The slide canvas is one Tab stop and takes focus when pressed; Tab and Shift+Tab cycle shapes only from it, and elsewhere follow the focus order. Slides' focus spec passes in the desktop (20 of 20). Built in `1741101` and `5ed9e3b`; see [the brief](briefs/done/14-slides-tab-cycles-shapes-only-on-the-slide.md).

## [2026-11-17] done | Brief 15: the undrawn screens fit a phone

On a phone the REST client and Git GUI show one pane at a time, the list first and the request or the diff as its own view with a Back arrow; CAD's status toggles, snaps and units sit in a More menu, its Layers table takes two lines per layer, and Bookmarks' search takes a row of its own. A new clip check in the overflow spec fails a control cut by a box; it passes at 390 and 360 on all 26 screens, Sheets (Univer's own controls) and PDF's Custom colour allow-listed with their reasons. Built in `f2df248` to `39a8fd9`, the first builder's session having ended on 2026-11-15; see [the brief](briefs/done/15-the-undrawn-screens-fit-a-phone.md).

## [2026-11-19] done | Brief 16: Slides' keys act where their job is

Delete, Backspace and the arrows act only with focus on the slide; PageUp, PageDown, Home and End work from anywhere except inside a control that takes them; Space only presses. CAD's Layers heads have a gap at 1280, the REST client's URL has its own row on a phone, and Solitaire's win line has no em dash. The overflow spec passes at 390 and 360 (52 of 52 run), the Slides focus spec 20 of 20. Built in `75d037b` and `5ba7f07`; see [the brief](briefs/done/16-slides-keys-act-where-their-job-is.md).

## [2026-11-19] done | Brief 17: the kit's fixes arrive and the workarounds go

The kit snapshot moved to imbatranimOS `c9f2735` (focus rings, motion-safe transitions, Classic dark's lifted accents, 44 px menu rows under 600 px). The ring on nine text fields and the scroll-area viewport outlines went; `098849f`'s soft-fill rings stay. CAD's More menu opens the snaps and the units as lists of their own so no menu is cut at 360. The focus spec passes in the four looks (100 of 100) with no Classic dark allowance, the overflow spec 52 of 52. Built in `f6c6298` to `60bde4d`; see [the brief](briefs/done/17-the-kit-fixes-arrive-and-the-workarounds-go.md).

## [2026-11-19] done | Brief 18: the REST client sidebar never scrolls sideways

The sidebar's rows sat in the kit's scroll content, which is `min-width: fit-content`, so a long entry widened it and Tab scrolled the list 56 px sideways, cutting "Collections". Both sections now sit in a `w-0 min-w-full` box, and names truncate. The kit is untouched; its default is a todo for imbatranimOS. Focus spec 24 of 24 in the four looks, overflow spec 14 of 14 run. Built in `a0d71c0`; see [the brief](briefs/done/18-the-rest-sidebar-never-scrolls-sideways.md).

## [2026-11-19] done | Brief 19: the kit's error mark and menu fixes arrive, and CAD's guard goes

The kit snapshot moved to imbatranimOS `a2e7636` (menu rows with `closeOnClick`, popups that scroll inside, the Input error mark, a vertical scroll area that stays in its column). CAD's list rows use `closeOnClick: false` and the 300 ms guard is gone; the REST sidebar's width wrapper is gone, held by a browser spec that fails on the old kit; Slides' font size list fits and scrolls at 390x640 and 360x800. No app marks an invalid kit field, so nothing changed there. Focus spec 100 passed in the four looks, overflow spec 52 passed. Built in `2468b20`, `d1e4c9b` and `2abdeac`; see [the brief](briefs/done/19-the-kits-error-mark-and-menu-fixes-arrive.md).

## [2026-11-20] maintenance | The redesign's board page copied into the repo

The estate redesign board is a private canvas, so `design/estate-redesign/` now holds a copy of this app's page on it and the build behind it: the directions, the judges' and the controller's rulings, the critique, the token hand-off, the board's notes, the owner's decisions, the proposed screens (as HTML with renders, or as the board's own artboard sources), and today's shots from before the redesign. It is the design record of brief 11, which built it; its README says what each file is. Prettier and the Docker build skip the folder.

## [2026-11-24] done | A group's build, published: `npm run prebuilt`

imbatranimOS can now install a group from its built output (its brief 118, `build.prebuilt`): an archive whose SHA-256 its catalog descriptor names beside the commit, which it checks before unpacking, building from source when anything differs. `npm run prebuilt -- <group>` (`tools/prebuilt.ts`, `packages/shared/src/build/prebuilt.ts`) builds the group at HEAD in a temporary worktree with its template's own install and build, and writes a deterministic gzipped ustar of the output: Accessories at 776182b gave the same digest twice. Under the OS's 1 GiB cap Office's own build is killed, and from its archive (8.1 MB) it installs in 4.6 s. Publishing the archive as a release asset is the owner's; [os/README.md](../os/README.md) has the steps.

## [2026-12-01] brief | Task 20: Find the AI tells in imbatranim-apps' UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/20-find-the-ai-tells-in-the-ui-text.md](briefs/done/20-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] brief | Task 20 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/20-find-the-ai-tells-in-the-ui-text.md](briefs/done/20-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] brief | Task 20 done: the AI tells in the apps' text and look

Research only. `wiki/ai-tells.md` lists what an unslop pass would change: 16 Change, 7 Owner and 22 Keep in the words
(dashes, colon connectors, one "throw away", pdf-lib jargon in PDF's form tooltips, two descriptor dashes); in the look,
0 detector hits on 285 files, 2 Change (a popover shadow and a backdrop blur in PDF), 1 Owner, 9 Keep. The Change rows
wait in `todos/unslop-the-ui.md` for the owner's go. Eight owner calls are on the page. Nothing outside `corpus/` changed.

## [2026-12-11] brief | Task 21 done: the CAD export's import cycle goes

The CAD export's types moved to `engine/export/types.ts`, so `job.ts` and `run.ts` no longer import each other. The lowered `no-circular` entry in `.dependency-cruiser.cjs` is gone and the rule is an error again; depcruise finds no cycle anywhere. The knip item in [the lowered-rules todo](todos/the-rules-and-flags-left-lowered-for-now.md) stays open. See [briefs/done/21-the-cad-export-cycle-goes.md](briefs/done/21-the-cad-export-cycle-goes.md).

## 2026-12-11

Brief 22 done: the UI text and look pass from brief 20 applied (16 word rows, two PDF look rows, owner calls 1, 2, 5, 6). The OS repo moved the Games and Developer pins to the new commit.

## [2026-12-11] done | Task 23: dependency install scripts run only when approved

0d1451b. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: denied `protobufjs`, `vue-demi`. See [the brief](briefs/done/23-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-12] todo | Task 24 filed: the PDF engine's unused index files

Knip lists five files nothing imports. [24](briefs/done/24-the-pdf-engines-unused-index-files-go.md) deletes them and the ignore block that hid them.

## [2026-12-12] todo | Task 25 filed: security updates: the spreadsheet reader's unzip and the lint tools

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. The sheets app opens `.xlsx` files with `exceljs`, whose unzip package can write outside its target folder. [Task 25](briefs/done/25-security-updates-the-spreadsheet-readers-unzip-and-the-lint-tools.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Task 26 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Task 26](briefs/done/26-node-26-15-0-and-npm-11-21-3.md) has the files and the versions; it comes after Task 25. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. In a trial run in a container, 3 web tests failed over Node's own `localStorage`; the brief has the cure. No code or version changed here.

## [2026-12-14] done | Task 25: security updates, the spreadsheet reader's unzip and the lint tools

house-style 1.9.0 (`eslint` 10.17.0, `typescript-eslint` 8.75.0), `unzipper` 0.12.5 override, `cross-spawn`, `minimatch`, `ws` moved. `npm audit` 18 to 5 (`glob` 7 under `exceljs`, accepted in [decisions](wiki/decisions.md)). See [the brief](briefs/done/25-security-updates-the-spreadsheet-readers-unzip-and-the-lint-tools.md).

## [2026-12-14] done | Task 26: Node 26.15.0 and npm 11.21.3

5fbdbf2. `.nvmrc`, `engines`, `packageManager` and `@types/node` 26.6.12 moved; Vitest runs with `--no-experimental-webstorage`. Same test count (962 + 3 skipped) as Task 25. See [the brief](briefs/done/26-node-26-15-0-and-npm-11-21-3.md).

## [2026-12-15] done | Task 24: the PDF engine's unused index files go

5697c2b. Five barrel `index.ts` files and knip's ignore block for them deleted; the lowered-rules todo closes. Same test count (962 + 3 skipped). See [the brief](briefs/done/24-the-pdf-engines-unused-index-files-go.md).

## [2026-12-21] done | Task 27: house-style 1.10.0, the vendored check and fast check

b423194. `vendor/house-style/` synced to 1.10.0; `check` calls `vendor/house-style/bin/check.mjs` with the repo's steps and `check:fast` keeps the typecheck and calls `vendor/house-style/bin/check-fast.mjs`. `tools/check.mjs` and `tools/check-fast.mjs` are deleted; nothing else named them and knip's `entry` had no `scripts/*` line. See [the brief](briefs/done/27-house-style-1-10-0-the-vendored-check-and-fast-check.md).

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. `npm run check` passes.

## [2026-12-22] todo | Task 28 filed: a checked model of the apps' data store, and charts of the main flows

My-personal-skills read this repo for code whose steps can happen in more than one order. What qualifies: the data store. The reading left two suspicions, none run yet. The brief also asks for `docs/user-flows.md` and takes house-style 1.11.0. See [the brief](briefs/done/28-a-checked-model-of-the-apps-data-store.md).

## [2026-12-22] todo | Tasks 29 to 31 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 29](briefs/done/29-slides-and-cad-open-the-first-file-again.md), Slides and CAD open the first file again:
  after Save As, opening the first file did nothing, and a save could overwrite it with the other deck.
- [Task 30](briefs/done/30-compare-with-head-opens-the-right-file.md), Compare with HEAD opens the right file: with a
  subfolder open, Compare looked for `proj/sub/sub/f`.
- [Task 31](briefs/done/31-exports-nobody-uses-go.md), Exports nobody uses go: eighteen names that appear in no other
  place, half of them CAD's geometry helpers.

## [2026-12-22] done | Dependencies: faulty packages moved

From a dependency audit. `parse5` 8.0.1 to 8.1.1 (GHSA-wp8c-jm64-5g84, tests), with `entities` 8.1.0 to 9.0.0, and `semver` 6.3.1 to 6.3.2 and 7.8.5 to 7.8.6 (GHSA-rfgr-cjwv-66j6), in the lockfile only, through `npm audit fix` rather than `npm update`: no other package moved. The 7.x copy under `fastify` compares plugin versions, not outside input. `npm run check` passes (962 tests, 3 skipped) and the OS builds. It reaches the OS with its next pin.

## [2026-12-22] done | Task 28: a checked model of the apps' data store, and charts of the main flows

house-style 1.11.0 (9f34114), and the `verify-data-store` skill: a TLA+ model of the store with a replay of each broken path. With the desktop open in two places a task can be lost, doubled or changed back, because a move is two writes and a deleted row's id is used again. Tasks [32](briefs/done/32-an-id-is-never-used-twice.md), [33](briefs/done/33-moving-a-task-is-one-write.md) and [34](briefs/done/34-a-task-that-couldnt-be-added-keeps-its-words.md) filed. `check:conventions` ends with `check-models.mjs`. [User flows](../docs/user-flows.md) has three charts. No product code changed. See [data-store.md](wiki/data-store.md) and [the brief](briefs/done/28-a-checked-model-of-the-apps-data-store.md).

## [2026-12-22] done | Task 32: an id is never used twice

A new task, list, bookmark or folder gets a random id (`packages/shared/src/newId.ts`) instead of the highest one plus one, so a window that hasn't read again no longer deletes or ticks another row. A task's id is drawn once per change, so a save that is done again adds it once. Stored ids stay. The four replays pass as plain tests, and the model runs with `OwnIds` `TRUE`. See [the brief](briefs/done/32-an-id-is-never-used-twice.md) and [data-store.md](wiki/data-store.md).

## [2026-12-22] done | Task 33: moving a task is one write

A task stays in the file it was added to and gets a `listId` when it is on another list, so a move and a deleted list are one write each, and nothing another window does can fall in between. Files from before are read as they are; `load` takes out a copy that a stopped move left, and reads again when that write is refused. `writeFirst` is gone. Every replay is a plain test, and the model runs with `OneWrite` `TRUE`. See [the brief](briefs/done/33-moving-a-task-is-one-write.md) and [data-store.md](wiki/data-store.md).

## [2026-12-22] done | Task 29: Slides and CAD open the first file again

The kit ignores a second pick of the file a window was started with, so both apps now read it again themselves, as PDF does, and Sheets does so for a file it had refused. A save that ends after another file was opened, or a new one begun, no longer gives that one its name and version, which sent the next save over the wrong file; a read waits for a write that is under way. Docs had nothing to repair. See [the brief](briefs/done/29-slides-and-cad-open-the-first-file-again.md), [slides.md](wiki/slides.md) and [cad.md](wiki/cad.md).

## [2026-12-22] fix | Reload, New and a late save leave the right document

Three faults left beside brief 29's, each shown by a test before the fix. In Slides, "Reload from disk" after Save As read the file the window was opened with, and in a new deck saved for the first time it emptied the deck; it now reads the file saved to. In CAD, New did not stop a drawing that was still opening, which then replaced the new one. In PDF, a save that ended after another document was open wrote its version onto that one, whose next save then asked about a change nobody made.

## [2026-12-22] done | Task 34: a task that couldn't be added keeps its words

`mutate` has an `onError` that runs after the notice, and Todo uses it to put the words back into the line when it is still empty. See [the brief](briefs/done/34-a-task-that-couldnt-be-added-keeps-its-words.md).

## [2026-12-22] done | Task 31: exports nobody uses go

Eighteen exports with no user are deleted, with `pointAtParam` and Todo's `renameList` behind them. Todo has no way to rename a list; whether it should is a question for the owner. See [the brief](briefs/done/31-exports-nobody-uses-go.md).

## [2026-12-23] todo | Task 35: Todo renames a list

From the owner's answer: the open list gets a button that renames it, the way Bookmarks renames a folder. See [the brief](briefs/done/35-todo-renames-a-list.md).

## [2026-12-23] done | Task 35: Todo renames a list

The open list has a "Rename this list" button that opens the kit's prompt with the name in it; `renameList` and `useRenameListMutation` are back. See [the brief](briefs/done/35-todo-renames-a-list.md).

## [2026-12-23] todo | Tasks 36 to 38 filed: the third improvements sweep

Sheets and the PDF engine were run in a copy, in headless Chromium against the fake system, with made-up files, and
each finding was run a second time and checked in the code before it became a brief. The saved PDF was drawn by
pdf.js and by poppler. Nothing was built.

- [Task 36](briefs/done/36-sheets-saves-every-cell-as-it-is-shown.md), Sheets saves every cell as it is shown:
  filled-down formulas stay formulas, a cell with two lines or a bold word is no longer dropped, and a date in a CSV
  stays a date.
- [Task 37](briefs/done/37-text-typed-on-a-pdf-is-saved-whole.md), Text typed on a PDF is saved whole: accents and
  long lines survive in PDF text boxes, and a form with a Romanian name can be saved.
- [Task 38](briefs/done/38-sheets-keeps-widths-merges-and-hidden-columns.md), Sheets keeps widths, merges and hidden
  columns: a workbook opens with its column widths, row heights, merged cells, frozen panes and hidden rows and
  columns, and keeps them after a save.

## [2026-12-23] done | Task 36: Sheets saves every cell as it is shown

A formula filled down stays a formula in every cell, a cell with two lines or a bold word is in the file, TRUE is saved as TRUE, and a CSV has its dates and times as they are shown. Text with a line break opens in Univer's own form too, because the next edit of a plain value drops the break. A formula that can't be read stops the save and names its cell. Read with openpyxl, a file with every kind of cell comes back the same, except for what [sheets-app.md](wiki/sheets-app.md) lists as still lost. See [the brief](briefs/done/36-sheets-saves-every-cell-as-it-is-shown.md).

## [2026-12-23] done | Task 38: Sheets keeps widths, merges and hidden columns

A workbook opens with its column widths, row heights, merged cells, frozen panes and hidden rows, columns and sheets, and a save writes them. The warning no longer names merged cells or frozen panes. An undo that takes something back turns Save on. See [the brief](briefs/done/38-sheets-keeps-widths-merges-and-hidden-columns.md) and [sheets-app.md](wiki/sheets-app.md).

## [2026-12-23] todo | Task 39 filed: a browser's bookmarks import whole

From the third improvements sweep, filed once Sheets' tasks were out of the checkout. One bookmark with a long title
or a long address stops a whole import, and so does a folder of 501. The fault was run in a copy before filing.
Nothing was built.

- [Task 39](briefs/done/39-a-browsers-bookmarks-import-whole.md), A browser's bookmarks import whole: long titles and
  names are shortened, an address that is too long is skipped and counted, and the limit of 500 in one folder no
  longer applies to an import.

## [2026-12-23] done | Task 37: Text typed on a PDF is saved whole

Text boxes and form fields are drawn with Helvetica, or with the letters they need of Liberation Sans 2.1.5, which loads on the first text that needs it. A long line wraps, a box grows until its lines fit, and the screen shows the lines the file will have. A form with "Ștefan Țăran" saves. A letter the font lacks is refused when it is typed, by name. pdf.js and poppler read every letter back, also after a second save. See [the brief](briefs/done/37-text-typed-on-a-pdf-is-saved-whole.md) and [pdf-typed-text.md](wiki/pdf-typed-text.md).

## [2026-12-23] done | Task 39: A browser's bookmarks import whole

A long title or folder name is shortened and ends in an ellipsis, an address over 2,048 characters is skipped and counted, and one folder can take more than 500. The notice says how many were skipped and shortened. A folder of 2,000 takes 2.5 s to fill the page after the click, with React's production build on a busy laptop. See [the brief](briefs/done/39-a-browsers-bookmarks-import-whole.md).

## [2026-12-23] descriptor | The Office template carries the server's install line

`os/descriptor.template.json` now has `server.install` (`npm ci --omit=dev --workspace=server`), as the OS's catalog file has had it since 2026-11-24. The two files differed in that one line, so a pin move that copied the template over the catalog file would have dropped it. `osBuild.test.ts` and `os/README.md` name the line.

## [2026-12-24] done | Task 30: Compare with HEAD opens the right file

With a folder inside a repository open, Git GUI's "Compare with HEAD" opens the file that is listed: its path is the status answer's new `top` joined with the listed path. A system that gives no `top` gets the opened folder, as before. Once a status has named the top, every git call asks there, so a switch to a branch without the opened folder no longer ends in "not found"; the window keeps the opened folder's name. See [the brief](briefs/done/30-compare-with-head-opens-the-right-file.md).

## [2026-12-24] todo | Git, what the Compare brief left

Five things task 30's builder noticed and left: a stash can't be made without a label, a slow answer still fills
another repository's list, a recent folder that a branch removed, who the fix reaches, and a test helper that passes
on a missing button. [The todo](todos/git-what-the-compare-brief-left.md).

## [2026-12-24] todo | Tasks 40 to 52 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 40](briefs/done/40-a-late-git-answer-never-fills-another-repository.md), A late git answer never fills another
  repository: a slow answer for a repository that was left no longer fills the lists of the one now open in Git GUI.
- [Task 41](briefs/done/41-a-stash-can-be-made-without-a-label.md), waits for its drawing, A stash can be made
  without a label: Git GUI's Stash dialog takes an empty label, as git does.
- [Task 42](briefs/done/42-a-test-fails-when-its-button-cannot-be-pressed.md), A test fails when its button can't be
  pressed: the tests' click helper throws on a disabled button, and no test clicks through a question mark any more.
- [Task 43](briefs/done/43-sheets-keeps-excels-theme-colours.md), Sheets keeps Excel's theme colours: colours that a
  workbook takes from its theme or from Excel's numbered palette are shown and saved.
- [Task 44](briefs/done/44-sheets-keeps-error-values-and-the-look-of-empty-cells.md), Sheets keeps error values and
  the look of empty cells: an error typed as a value, a fill or border on an empty cell and the borders of a merged
  cell are kept.
- [Task 45](briefs/done/45-a-csv-number-is-saved-as-it-was-written.md), A CSV number is saved as it was written: a
  number in a CSV that nobody changed goes back as its own characters, a plus sign and end zeros included.
- [Task 46](briefs/done/46-sheets-keeps-default-heights-groups-and-very-hidden-sheets.md), Sheets keeps default
  heights, groups and very hidden sheets: a sheet's own default row height, its groups of rows and columns, and a very
  hidden sheet survive a save.
- [Task 47](briefs/done/47-a-formula-in-a-cell-with-a-link-stays-a-formula.md), A formula in a cell with a link stays
  a formula: a formula in a cell that also has a link opens and is saved as a formula.
- [Task 48](briefs/done/48-the-sheets-warning-names-hidden-unused-rows.md), waits for its drawing, The Sheets
  warning names hidden unused rows: the warning on opening says that a sheet's "hide all unused rows" setting will be
  lost.
- [Task 49](briefs/done/49-newer-excel-functions-compute-and-are-saved-by-excels-names.md), Newer Excel functions
  compute, and are saved by Excel's names: XLOOKUP, STDEV.S and the other functions Excel stores with a prefix compute
  in Sheets, and Excel knows them after a save.
- [Task 50](briefs/done/50-an-array-formula-stays-an-array-formula.md), An array formula stays an array formula: an
  array formula from Excel recomputes in Sheets instead of turning into #SPILL!, and is saved with its range and
  values.
- [Task 51](briefs/done/51-a-link-stays-on-its-cell-through-a-save.md), A link stays on its cell through a save: web
  links, places in the workbook and their tips stay on their cells when Sheets saves.
- [Task 52](briefs/done/52-the-sheets-warning-no-longer-names-links.md), waits for its drawing, The Sheets warning
  no longer names links: Sheets no longer warns that hyperlinks will be lost, because a save keeps them.

## [2026-12-24] todo | Sheets, what a save drops without a word

Protection, print settings and about a dozen looks go at a save, and the bar doesn't name them. Found while tasks 43
to 52 were written. In [the todo](todos/sheets-what-a-save-drops-without-a-word.md), for a later choice.

## [2026-12-24] done | Task 49: Newer Excel functions compute, and are saved by Excel's names

XLOOKUP, STDEV.S and the other functions that Excel stores with a prefix compute in Sheets, and a save writes the prefix back. Before, an edit turned their results into `#NAME?`, in the file too. `engine/functionNames.ts` has the list. See [the brief](briefs/done/49-newer-excel-functions-compute-and-are-saved-by-excels-names.md).

## [2026-12-24] done | Task 43: Sheets keeps Excel's theme colours

A colour that a workbook takes from its theme or from Excel's numbered palette is shown in Sheets and saved as RGB, for text, fills, borders and runs. Before, a header's fill and its white text were gone on opening and in the saved file. `engine/palette.ts` computes the tints as Excel's palette shows them. See [the brief](briefs/done/43-sheets-keeps-excels-theme-colours.md).

## [2026-12-24] done | Task 44: Sheets keeps error values and the look of empty cells

An error typed as a value (`#N/A`), the fill, border and format of an empty cell, and the borders of a merged cell are shown in Sheets and kept by a save. A formula that ends in one of Excel's seven errors is saved with an error, not with the word as text. See [the brief](briefs/done/44-sheets-keeps-error-values-and-the-look-of-empty-cells.md).

## [2026-12-25] done | Task 46: Sheets keeps default heights, groups and very hidden sheets

A sheet's own default row height, its groups of rows and columns, and a very hidden sheet survive a save in Sheets. Rows open at the default height a person set in the file; an automatic one changes nothing. A very hidden sheet that somebody shows is an ordinary one from then on. See [the brief](briefs/done/46-sheets-keeps-default-heights-groups-and-very-hidden-sheets.md).

## [2026-12-25] done | Task 47: A formula in a cell with a link stays a formula

A formula in a cell that also has a link opens in Sheets as a formula and is saved as one. ExcelJS dropped it, so the last result stayed as a fixed number, or nothing at all. The links are taken out of the file before ExcelJS reads it; the warning still names them. See [the brief](briefs/done/47-a-formula-in-a-cell-with-a-link-stays-a-formula.md).

## [2026-12-25] done | Task 45: A CSV number is saved as it was written

A number in a CSV that nobody changed is saved in its own characters: `+40712000000`, `1.50` and `1e5` come back as they were. It is still a number in the window, so a sum counts it. See [the brief](briefs/done/45-a-csv-number-is-saved-as-it-was-written.md).

## [2026-12-25] done | Task 40: A late git answer never fills another repository

In Git GUI, an answer that comes after another repository was opened no longer fills that one's lists, switches its buttons on, or empties its message box. An action of the repository that was left still finishes and still says so. See [the brief](briefs/done/40-a-late-git-answer-never-fills-another-repository.md).

## [2026-12-25] done | Task 42: A test fails when its button can't be pressed

A test that presses a missing or a greyed out button now fails and names the button. No test had been doing it. See [the brief](briefs/done/42-a-test-fails-when-its-button-cannot-be-pressed.md).

## [2026-12-25] filed | Task 53, from what task 40 left

- [Task 53](briefs/done/53-git-gui-asks-only-about-what-it-shows.md), Git GUI asks only about what it shows: a branch
  picked while another repository loads isn't sent to that one, and a late refresh doesn't bring back the diff of a
  file that is no longer picked.
- [Sheets, what a save drops without a word](todos/sheets-what-a-save-drops-without-a-word.md) got a fifth item: the
  mark beside a closed group, and the default row height of a sheet with a very long name.

## [2026-12-25] unblocked | Task 41: the owner's yes to the drawing

[Task 41](briefs/done/41-a-stash-can-be-made-without-a-label.md) is free to build. The pictures and their README are
in `design/41-a-stash-can-be-made-without-a-label/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] unblocked | Task 48: the owner's yes to the drawing

[Task 48](briefs/done/48-the-sheets-warning-names-hidden-unused-rows.md) is free to build. The pictures and their
README are in `design/48-the-sheets-warning-names-hidden-unused-rows/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] unblocked | Task 52: the owner's yes to the drawing

[Task 52](briefs/done/52-the-sheets-warning-no-longer-names-links.md) is free to build. The pictures and their README
are in `design/52-the-sheets-warning-no-longer-names-links/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] fix | Minesweeper's columns are as wide as its cells

The board's columns were fixed at 24 px while a cell is 19.5 px in the OS, whose spacing step is 3.25 px, so there were
gaps between the columns. The columns now take their width from the cells: 1 px between cells both ways, measured with the
OS's theme. A test holds it.

## [2026-12-25] done | Task 53: Git GUI asks only about what it shows

In Git GUI, a branch picked from the list of the repository before is no longer sent to the one that is loading, and a late refresh or a staged hunk no longer brings back the diff of a file that isn't picked any more. A list that was replaced while it was open no longer asks "Switch to null?". See [the brief](briefs/done/53-git-gui-asks-only-about-what-it-shows.md).

## [2026-12-25] done | Task 50: An array formula stays an array formula

In Sheets, a workbook with an array formula no longer turns to `#SPILL!` at the first change, and a save keeps the array, its range and every value. What a save keeps moved from [sheets-app.md](wiki/sheets-app.md) to [sheets-save.md](wiki/sheets-save.md). See [the brief](briefs/done/50-an-array-formula-stays-an-array-formula.md).

## [2026-12-25] done | Task 51: A link stays on its cell through a save

In Sheets, a save keeps every link with its address, its place and its tip, on the cell it was on. Nothing shows it yet, and the warning still names links until [task 52](briefs/done/52-the-sheets-warning-no-longer-names-links.md). See [the brief](briefs/done/51-a-link-stays-on-its-cell-through-a-save.md).

## [2026-12-25] brief | Task 54: an array with one result keeps its value in every cell

Found when task 50 was checked: a fixed array with a single result loses the numbers in its other cells on a save, which it
didn't before. It is built before the apps' next release. [Task 54](briefs/done/54-an-array-with-one-result-keeps-its-value-in-every-cell.md).

## [2026-12-25] done | Task 54: An array with one result keeps its value in every cell

In Sheets, a formula entered over several cells with a single result, `{=SUM(A1:A3)}` over `C1:C3`, shows and saves that result in every cell again, as Excel does. Task 50 had left it in the first cell alone; no release had it. See [the brief](briefs/done/54-an-array-with-one-result-keeps-its-value-in-every-cell.md).

## [2026-12-25] done | Task 41: A stash can be made without a label

Git GUI's Stash button works while the label is empty, and git names the stash. The dialog is the app's own, from the kit's parts ([the drawing](../design/41-a-stash-can-be-made-without-a-label/README.md)). See [the brief](briefs/done/41-a-stash-can-be-made-without-a-label.md).

## [2026-12-25] done | Task 48: The Sheets warning names hidden unused rows

Sheets' warning on opening names hidden unused rows, which a save doesn't keep ([the drawing](../design/48-the-sheets-warning-names-hidden-unused-rows/README.md)). See [the brief](briefs/done/48-the-sheets-warning-names-hidden-unused-rows.md).

## [2026-12-25] brief | Task 52 corrected: links are named when one would be lost

Its builder stopped, because a save still loses a link on an empty cell. The warning keeps today's words for such a workbook and
drops links for every other. [Task 52](briefs/done/52-the-sheets-warning-no-longer-names-links.md).

## [2026-12-25] done | Task 52: The Sheets warning no longer names links

Sheets' warning on opening names links only when a save would lose one, as on an empty cell; for every other workbook they are gone from it ([the drawing](../design/52-the-sheets-warning-no-longer-names-links/README.md)). See [the brief](briefs/done/52-the-sheets-warning-no-longer-names-links.md).

## [2026-12-27] todo | Tasks 55 to 66 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-27 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 55](briefs/done/55-a-sheets-name-never-stops-a-workbook.md), A sheet's name never stops a workbook from
  opening or being saved: a workbook with a long sheet name or one called "History" opens and saves in Sheets, and its
  formulas follow the name.
- [Task 56](briefs/done/56-sheets-keeps-a-workbooks-author-and-title.md), Sheets keeps a workbook's author and title:
  a save in Sheets keeps the workbook's author, title and the other facts about it.
- [Task 57](briefs/done/57-the-mark-beside-a-closed-group-stays.md), The mark beside a closed group stays through a
  save: the row or column beside a closed group says that it is closed after a save in Sheets, and only that one.
- [Task 58](briefs/done/58-sheets-keeps-a-tabs-colour-and-hidden-gridlines.md), Sheets keeps a tab's colour, hidden
  gridlines and the zoom: a tab's colour, hidden gridlines and the zoom stay through a save in Sheets, also when they
  were set there.
- [Task 59](briefs/done/59-sheets-keeps-rotated-raised-and-double-underlined-text.md), Sheets keeps rotated, raised,
  lowered and double underlined text: rotated, raised, lowered and double underlined text stays through a save in
  Sheets, also when it was rotated there.
- [Task 60](briefs/done/60-sheets-keeps-how-a-sheet-is-set-up-for-paper.md), Sheets keeps how a sheet is set up for
  paper: landscape, paper, margins, scaling, headers and footers stay through a save in Sheets.
- [Task 61](briefs/done/61-sheets-keeps-the-cell-looks-it-cannot-show.md), Sheets keeps the cell looks it cannot show:
  patterns, gradients, indents, centring across cells and the finer lines of a cell stay through a save in Sheets.
- [Task 62](briefs/done/62-sheets-keeps-the-style-of-a-whole-column.md), Sheets keeps the style of a whole column or
  row: the style of a whole column or row stays through a save in Sheets, and a cell typed into it takes it on.
- [Task 63](briefs/done/63-sheets-keeps-print-areas-repeated-rows-and-page-breaks.md), Sheets keeps print areas,
  repeated rows and page breaks: a sheet's print area, the rows and columns repeated on each page and the page breaks
  stay through a save in Sheets and move with the rows.
- [Task 64](briefs/done/64-sheets-keeps-a-sheets-lock-and-its-open-cells.md), Sheets keeps a sheet's lock and the
  cells left open in it: a locked sheet stays locked through a save in Sheets, with its password, its open cells and
  what its lock allows.
- [Task 65](briefs/done/65-the-sheets-warning-names-sparklines.md), waits for its drawing, The Sheets warning names
  sparklines: the bar over the grid names sparklines, which a save in Sheets drops.
- [Task 66](briefs/done/66-git-guis-recents-keep-a-folder-missing-on-one-branch.md), Git GUI's recents keep a folder
  that one branch doesn't have: a repository reopened from Git GUI's recents opens on a branch that doesn't have its
  folder, and stays in the list.

## [2026-12-27] done | Task 55: A sheet's name never stops a workbook from opening or being saved

A sheet name that Excel doesn't take (too long, "History", taken) no longer stops a workbook in Sheets from opening or being saved: the sheet gets a name that Excel takes, and formulas and links follow. The wiki's page on what a save keeps was split; the layout has [its own](wiki/sheets-layout.md). See [the brief](briefs/done/55-a-sheets-name-never-stops-a-workbook.md).

## [2026-12-27] done | Task 56: Sheets keeps a workbook's author and title

A save in Sheets keeps a workbook's author, title and nine other facts about it; it used to say "Unknown" and today. See [the brief](briefs/done/56-sheets-keeps-a-workbooks-author-and-title.md).

## [2026-12-27] done | Task 57: The mark beside a closed group stays through a save

The row or column beside a closed group says so after a save in Sheets, where Excel draws its plus, and only that one. See [the brief](briefs/done/57-the-mark-beside-a-closed-group-stays.md).

## [2026-12-27] done | Task 58: Sheets keeps a tab's colour, hidden gridlines and the zoom

A save in Sheets keeps a tab's colour, hidden gridlines and the file's zoom, and the window shows the first two as the file has them. See [the brief](briefs/done/58-sheets-keeps-a-tabs-colour-and-hidden-gridlines.md).

## [2026-12-27] done | Task 59: Sheets keeps rotated, raised, lowered and double underlined text

Rotated, raised, lowered and double underlined text stays through a save in Sheets, and the window shows it as the file has it. The window was walked once for tasks 55 to 59. See [the brief](briefs/done/59-sheets-keeps-rotated-raised-and-double-underlined-text.md).

## [2026-12-27] done | Task 60: Sheets keeps how a sheet is set up for paper

Landscape, paper, margins, scaling, printed gridlines, headers and footers stay through a save in Sheets; a sheet that was set up for paper used to print as a plain upright grid afterwards. See [the brief](briefs/done/60-sheets-keeps-how-a-sheet-is-set-up-for-paper.md).

## [2026-12-27] done | Task 61: Sheets keeps the cell looks it cannot show

Patterned and graded fills, indents, centring across cells, shrinking text, reading order, accounting underlines, diagonal lines and the finer kinds of line stay through a save in Sheets. The window still doesn't show them. See [the brief](briefs/done/61-sheets-keeps-the-cell-looks-it-cannot-show.md).

## [2026-12-27] done | Task 62: Sheets keeps the style of a whole column or row

The style of a whole column or row (a fill, a number format, "not locked") stays through a save in Sheets, and a cell typed into it later has it in the saved file. The window looks as before. See [the brief](briefs/done/62-sheets-keeps-the-style-of-a-whole-column.md).

## [2026-12-27] done | Task 63: Sheets keeps print areas, repeated rows and page breaks

A sheet's print area, the rows and columns repeated on each page and its page breaks stay through a save in Sheets and move with the rows. What Sheets keeps for paper has [a page of its own](wiki/sheets-paper.md) in the wiki. See [the brief](briefs/done/63-sheets-keeps-print-areas-repeated-rows-and-page-breaks.md).

## [2026-12-27] done | Task 64: Sheets keeps a sheet's lock and the cells left open in it

A locked sheet stays locked through a save in Sheets, with its password, its permissions, its open cells and the ranges that some people may edit. Sheets itself still lets a person type anywhere. The window was walked once for tasks 60 to 64. See [the brief](briefs/done/64-sheets-keeps-a-sheets-lock-and-its-open-cells.md).

## [2026-12-27] unblocked | Task 65: the owner's yes to the drawing

[Task 65](briefs/done/65-the-sheets-warning-names-sparklines.md) is free to build. The owner chose "lose them" for a
single kind whose word is a plural, such as charts or sparklines. The pictures, their README and the sketch are in
`design/65-the-sheets-warning-names-sparklines/`. Moved from `blocked/` to `todo/`.

## [2026-12-27] done | Task 65: The Sheets warning names sparklines

A workbook with sparklines says on opening that a save in Sheets will lose them; before, the save took them out without a word. The sentence now says "lose them" for any single kind whose word is a plural, also for charts alone. See [the brief](briefs/done/65-the-sheets-warning-names-sparklines.md).

## [2026-12-27] done | Task 66: Git GUI's recents keep a folder that one branch doesn't have

A folder inside a repository stays in Git GUI's recent repositories, and opens from there, while a branch without it is checked out. The list keeps the repository's top beside such a folder. The walk in the OS after a deploy is still open in [the todo](todos/git-what-the-compare-brief-left.md). See [the brief](briefs/done/66-git-guis-recents-keep-a-folder-missing-on-one-branch.md).

## [2026-12-29] todo | Tasks 67 to 69 filed: the open todos, sorted

Every open todo was read against today's code. What was already repaired is closed, what waits on something outside
stays, and the rest became these briefs. Nothing was built.

- [Task 67](briefs/done/67-sheets-reads-no-underline-and-no-gridlines.md), Sheets reads "no underline" and "no
  gridlines" in every way a file writes them: a written "no underline" and a "no gridlines" said with a word open and
  are saved as the file says.
- [Task 68](briefs/done/68-turned-and-upright-text-is-readable-in-sheets.md), waits for its drawing, Turned text
  that wraps and upright text can be read in Sheets: a cell whose turned text also wraps, or whose letters stand
  upright, opens level and wrapped, and the file keeps its turn.
- [Task 69](briefs/done/69-an-open-coloured-tab-is-dark-in-dark.md), waits for its drawing, The open tab of a
  coloured sheet is dark in the dark theme: in the dark theme the open tab of a sheet with a colour has the dark
  background and white name of any other open tab.

## [2026-12-29] done | Task 67: Sheets reads "no underline" and "no gridlines" in every way a file writes them

Text that a file marks as not underlined opens and is saved without a line in Sheets. Hidden gridlines, headings and ruler, and a sheet from right to left, are read and saved also when the file says them with a word, as LibreOffice does. A hidden ruler was lost in both forms before. See [the brief](briefs/done/67-sheets-reads-no-underline-and-no-gridlines.md).

## [2026-12-30] unblocked | Task 69: the owner's yes to the drawing

[Task 69](briefs/done/69-an-open-coloured-tab-is-dark-in-dark.md) is free to build. The pictures, their README and the
sketch are in `design/69-an-open-coloured-tab-is-dark-in-dark/`. Moved from `blocked/` to `todo/`.

## [2026-12-30] unblocked | Task 68: the owner's yes to the drawing

[Task 68](briefs/done/68-turned-and-upright-text-is-readable-in-sheets.md) is free to build. The owner said yes to
turned text that wraps and no to upright text ("today reads better"): text whose letters stand one under the other
stays as it is. The pictures, their README and the sketch are in
`design/68-turned-and-upright-text-is-readable-in-sheets/`. Moved from `blocked/` to `todo/`.

## [2026-12-30] done | Task 69: The open tab of a coloured sheet is dark in the dark theme

In the dark theme the open tab of a sheet with a colour was a white box with a blue name. Now it has the dark background and white name of any open tab, and keeps its coloured line. The light theme and the other tabs look as before. See [the brief](briefs/done/69-an-open-coloured-tab-is-dark-in-dark.md).

## [2026-12-30] done | Task 68: Turned text that wraps can be read in Sheets

A cell whose turned text also wraps opens level and wrapped inside its cell in Sheets, so in a low row it no longer runs over its neighbours. A save writes the turn that the file had, unless somebody set another angle. Upright text stays as it was. See [the brief](briefs/done/68-turned-and-upright-text-is-readable-in-sheets.md).

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
