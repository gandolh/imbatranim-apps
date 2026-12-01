---
summary: What an unslop pass would change in imbatranim-apps' UI text and look, researched 2026-12-01 (brief 20, nothing changed). The words are mostly plain (16 Change, 7 Owner, 22 Keep of 45 findings; no AI vocabulary, no "Oops" or "Successfully", one exclamation mark, no emoji). The look is clean (detector 0 hits on 285 files, 1 Keep hit on 8 dev-harness files; 12 judged findings, 2 Change, 1 Owner, 9 Keep). The Change rows wait in the todo for the owner's go.
updated: 2026-12-01
---

# AI tells in imbatranim-apps' text and look

Research for [brief 20](../briefs/todo/20-find-the-ai-tells-in-the-ui-text.md). Nothing outside `corpus/` changed. The
16 word Changes and 2 look Changes are in [the todo](../todos/unslop-the-ui.md), which waits for the owner's go. Quoted
strings are copied from the source as of 2026-12-01, so they keep its curly quotes.

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | UI strings read | 2,795 candidates from an AST pass (every string, template literal and JSX text run outside imports, JSX class names and object keys; each ternary branch once), plus the marketplace names and descriptions in the five descriptors. Many candidates are XML, CSS values, command keywords and ids, so the real count of sentences is lower and was not counted by hand |
| Words | Files read | 196 of the 210 non-test source files (141 of them hold candidates), across Slides, Docs, Sheets, PDF, CAD, Todo, Bookmarks, Git GUI, REST client, the two games and `packages/shared/src`, plus the five `descriptor.template.json` files. For each file the extracted strings were read, and the code around each finding. The 14 files left out are build tooling and test helpers (see Left out) |
| Words | Findings | 45: 16 Change, 7 Owner, 22 Keep |
| Words | Change and Owner, by pattern | 13 (dashes): 6. 11 (synonyms): 5. 31 (plain word): 5. 14 (colon connector): 2. 26 (jargon): 2. 28 (garbled), 24 (hedge), 27, 10, 19 (curly quotes) and 20 (exclamation mark): 1 each |
| Look | Files given to the detector | 285 (199 `.ts`, 86 `.tsx`, 75 of them tests), plus 8 in the CAD harness and the shared test helpers (1 `.css`, 2 `.html`, 1 `.tsx`, 4 `.ts`) |
| Look | Detector hits, by rule | 0 on the 285, with config and with `--no-config`. 1 on the harness run: `overused-font`, 1, Keep |
| Look | Judged findings | 12: 2 Change, 1 Owner, 9 Keep |

The apps are plain. Messages name a cause and what still works, and the Office apps' words are the approved board's.
The few tells are mechanical: dashes as ranges or blanks, colons as connectors, one dialog saying "throw away" for
discard, and PDF form tooltips in pdf-lib's words. The look has none of the
detector's families: the apps have no stylesheet of their own, and nearly every class is one of the kit's tokens. The two look Changes are
one arbitrary popover shadow and one backdrop blur, both in PDF and neither drawn on the board.

## What was searched

- **Words.** `apps/*/src/`, `accessories/apps/*/src/`, `developer/apps/*/src/`, `games/` (not named in the brief, same
  repo, so read too), `packages/shared/src/` (but not `build/` or `testing/`), and the error classes and `throw` sites in `packages/pdfcore-engine/src/`
  that PDF shows (`msgOf(err)` in `FormsPanel.tsx` and `OrganizeView.tsx`). Not searched: tests, comments, the corpus,
  `vendor/` (the kit's `fileFailureText` and the rest are third-party), seed data, and the vendored Univer and SuperDoc
  chrome. The apps have no web manifest or meta description; the
  marketplace names and descriptions in each group's `os/descriptor.template.json` are the equivalent, so they were read.
  The detector can't read JSON.
- **Greps.** `—`, `–`, `…`, `“ ” ‘ ’`, `!` inside strings, emoji and symbol ranges, entities (`&rsquo;`, `&ldquo;`,
  `&hellip;`, `&mdash;`, `&ndash;`: only `&amp;` matched, Owner call 2), the AI vocabulary uncut over the source and the
  five descriptors (the skill's lists for patterns 7, 8, 23, 26 and 31, plus additionally, crucial, delve, enhance,
  seamless, robust, leverage, empower, vibrant, effortless, powerful) and the UI phrases (`Oops`, `Whoops`, `Uh oh`,
  `Successfully`, `Something went wrong`, `Please `, `Welcome to`, `Get started`, `Let's`, `Click here`). No UI string
  matched the vocabulary or the phrases; `Something went wrong` is one unused default (the Keep row for `errors.ts:1`).
  Then the extractor's list for each file was read, and each thing the interface names was listed with its names.
- **Look.** On 2026-12-01, from the repo root: `node <run folder>/impeccable/scripts/detect.mjs --json apps/cad/src
  apps/docs/src apps/pdf/src apps/sheets/src apps/slides/src accessories/apps developer/apps packages/shared/src
  games/apps games/shared`. Stderr was empty, so it did not run degraded. Result `[]`. Again with `--no-config
  --no-design-system --no-inline-ignores`: `[]`. The repo has no `.impeccable` config; `DESIGN.md` at the root records
  roles, not rules, so both runs matched. A third run over `apps/cad/harness accessories/shared developer/shared
  games/shared` found the one hit. The detector reads TSX, JSX, CSS and HTML, and scans `.ts`; the apps hold only
  `.ts` and `.tsx`. Then the class strings were grepped by hand for side borders (`border-l/r`), gradients, glows, blur,
  pulse, bounce, uppercase and violet or indigo palettes, and the main components were read against the slop test.
  `design/estate-redesign/` (README, directions, board notes, critique, controller rulings, twins) was read for rulings.
- **Left out.** Rendered checks (contrast at real sizes, overflow, motion) need a running app. The 14 files not read:
  `packages/shared/src/build/*`, `testing/*` and the `fencedSystem.ts` helpers, whose errors are build-tool and test
  messages that never reach a window. The board covers Slides, Docs, Sheets and PDF only; CAD, Todo, Bookmarks, Git GUI, the REST client and the games were never drawn.

## The words, before and after

Change findings (the twelve that show each pattern best; all 16 are in the todo):

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/cad/src/engine/commands/registry.ts:108` | `"Enter color number (1–255):"` | `"Enter color number (1 to 255):"` | 13 |
| `apps/cad/src/shell/useCadFile.tsx:85` | `CAD cannot write DWG: Save offers` | `CAD cannot write DWG, so Save offers` | 14 |
| `apps/cad/src/engine/geom/edit.ts:58` | `The offset would be smaller than nothing.` | `The offset radius would be zero or less.` | 31 |
| `apps/pdf/src/forms/FormsPanel.tsx:118` | `Bake all field values into the page and remove the widgets` | `Write all field values into the page and remove the form fields` | 26, 31 |
| `apps/pdf/src/organize/OrganizeView.tsx:194` | `<span>page(s)</span>` | `<span>{everyN === "1" ? "page" : "pages"}</span>` | 24 |
| `developer/apps/git-gui/src/GitGui.tsx:244` | `Throw away your changes to ${paths[0]}? This cannot be undone.` | `Discard your changes to ${paths[0]}? This cannot be undone.` | 11 |
| `developer/apps/git-gui/src/GitGui.tsx:303` | `Branch name: letters, digits and - _ / . are allowed` | `A branch name can use letters, digits and - _ / .` | 14 |
| `developer/apps/rest-api-client/src/RestApiClient.tsx:113` | `That isn’t the earlier saved requests` | `That isn’t the file with the earlier saved requests` | 28 |
| `developer/apps/rest-api-client/src/components/Sidebar.tsx:102` | `"—"` (the blank for a history entry with no status) | `"none"` | 13 |
| `games/apps/minesweeper/src/Minesweeper.tsx:191` | `Cleared!` | `Cleared.` | 20 |
| `games/os/descriptor.template.json:43` | `Klondike — draw 1 or 3, unlimited undo, auto-finish` | `Klondike, draw 1 or 3, unlimited undo, auto-finish` | 13 |

- **Dashes.** CAD's two colour prompts use an en dash for a range, while the next message says "from 1 to 255"
  (`registry.ts:133`). The history row in the REST client shows an em dash for a request with no status code.
- **Colon as a connector.** The DWG note and the branch-name hint join two clauses with it. A colon before a cause or a
  list stays (the Keep rows for `useReaderController.ts:151` and the file-name prefix).
- **One action, two names.** Git GUI's dialog is titled "Discard changes", its button says "Discard" and its toast says
  "Changes discarded", but the body says "Throw away". The proposal uses the drawn word of the other three. The tooltip
  `Restore these files from HEAD` (`GitGui.tsx:517`) stays: it names the mechanism.
- **Jargon.** `canvas`, `Bake` and `widgets` are pdf-lib's words; the button "Flatten all" is a term of art and stays.

Keep rows (each with its reason):

| File and line | Text | Reason |
|---|---|---|
| `apps/pdf/src/app/EmptyState.tsx:17` | `Read, search, mark up, fill in, sign and rearrange your PDFs. Everything runs on-device.` | Word for word on the Direction sheet's PDF empty state |
| `apps/slides/src/App.tsx:33`, `apps/docs/src/Docs.tsx:291`, `apps/sheets/src/Sheets.tsx:235` | `Nothing open`, with `Open a document`, `Opening {state.name}…`, `Loading document…`, `Loading spreadsheet…` | The board draws every empty, loading and refused state of the four apps |
| `apps/docs/src/lib/formats.ts:36`, `apps/slides/src/engine/formats.ts:33` | `${known} is not supported. Docs reads .docx files.` and the Slides, Sheets and long password-protected forms (`apps/slides/src/engine/formats.ts:44`) | Drawn, with the refusal text; each names the format and what the app reads |
| `apps/pdf/src/shell/TopBar.tsx:78`, `apps/pdf/src/shell/Tools.tsx:20` | `Save (Ctrl+S), write changes back to the file`, `Sign: capture a signature and stamp it on the page` | The board's reopened wording; the colon replaced an em dash the Floor forbids |
| `apps/slides/src/editor/Toolbar.tsx:210` | `Slide ${s.current + 1} of ${s.slideCount}` | Drawn as `Slide 1 of 6` |
| `apps/pdf/src/editor/AnnotateToolbar.tsx:43` | `Saffron`, `Rose`, `Leaf`, `Sky`, `Ink`; `Colour`, `Font colour` | Drawn, so the British spelling and the swatch names are approved |
| `apps/cad/src/engine/commands/draw.ts:11` | `Specify first point:` and the other command-line prompts | AutoCAD's own vocabulary; the keywords in them (`kw("Color", "C")`, `registry.ts:97`) are typed and matched by the code |
| `apps/cad/src/ui/Toolbar.tsx:149` | `Open… (DXF, DWG)`, `Save as…`, `Export as SVG…` | Each ellipsis opens a dialog |
| `accessories/apps/bookmarks/src/Bookmarks.tsx:303` | `Delete “${group.name}” and everything in it (${parts.join(" and ")})? This cannot be undone.` | Names what is lost; the same plain form in Todo and Git GUI |
| `apps/sheets/src/Sheets.tsx:165` | `This workbook has ${count} sheets, but a CSV file holds only one. Saving will write …` | Cause, consequence and the way out, with the numbers |
| `apps/cad/src/shell/dwg.ts:35-56` | Ten DWG failure messages | Each names the file, the cause and what still works |
| `apps/pdf/src/app/useReaderController.ts:151` | `Could not open “${name}”: ${msgOf(err)}` | A colon before the cause, not a connector |
| `apps/slides/src/editor/Editor.tsx:333`, `:648`, `apps/sheets/src/Sheets.tsx:104`, `apps/cad/src/shell/useCadFile.tsx:230` | `${fileName(choice.path)}: Slides inserts PNG, JPEG, GIF and BMP pictures.` and three like it | A file name then its message, a label prefix |
| `games/apps/minesweeper/src/Minesweeper.tsx:192` | `Boom. F2 for a new game.` and `Right-click or F to flag · click a number to chord` | Terms of art for the game; no feeling in place of a fact |
| `developer/apps/git-gui/src/lib/errors.ts:1` | `Something went wrong` | A default no caller reaches: `GitGui.tsx:121,172,189,205` all pass their own text |
| `developer/apps/rest-api-client/src/lib/interpolate.ts:114` | `A variable turned this into a ${scheme.scheme} URL. Only http and https can be sent.` and the curl parser's messages | Each says the cause and the fix |
| `apps/slides/src/editor/NotesPane.tsx:55`, `apps/slides/src/engine/model.ts:826` | `Click to add notes`, `Click to add title` and the other placeholder prompts | PowerPoint's own placeholder text, which people know from other office apps |
| `apps/slides/src/engine/zip.ts:46`, `apps/cad/src/engine/dxf/tags.ts:13` | `This presentation is a ZIP64 package, too large to open here.`, `This is a binary DXF. CAD reads ASCII DXF files only.` and the six like them | Engine messages that reach the refused screen; each names the cause, and the DXF ones the fix |
| `apps/cad/src/engine/geom/edit.ts:331` | `The line would shrink to nothing.` (also `:116`) | Plain and concrete, unlike `:58`; says what would happen |
| `apps/cad/src/engine/commands/modify.ts:24` | `CAD cannot edit yet (dimensions, hatches…) left out.` | The order makes the reader backtrack, but every rewrite found was longer, and it names the count, the cause and the examples |
| `developer/os/descriptor.template.json:43` | `send them through the authed backend proxy` | "authed" is shorthand, but the Developer group's readers use it, and the fuller word is 7 characters longer |
| `os/descriptor.template.json:5`, `accessories/os/descriptor.template.json:44` | `Office apps built and installed together.`, `Save and organize links` and the other marketplace lines | Plain; each says what the app does |

## The look, before and after

The detector had one hit and nothing on the 285 app files. The hand-read findings:

| File and line | What is there | Verdict | Rule or test point |
|---|---|---|---|
| `apps/pdf/src/editor/PageAnnotateLayer.tsx:256` | The note editor's 1 px border with `shadow-[0_10px_28px_rgba(0,0,0,0.4)]` | Change: `shadow-(--k-shadow-menu)`, the kit's menu shadow | Thin border with a wide soft shadow; not drawn (class from 2026-10-21, before the board) |
| `apps/pdf/src/Pdf.tsx:246` | The drop overlay with `backdrop-blur-sm` over `bg-surface/80` | Change: drop the blur | Glass blur; not drawn (class from 2026-10-21, before the board) |
| `apps/cad/harness/desktop.css:60` | `font-family: "Space Grotesk"` (`overused-font`) | Keep: the dev harness page for the CAD spike, never built into the app | Detector hit, other job |
| `apps/slides/src/App.tsx:32`, `apps/docs/src/Docs.tsx:290` | A 40 px thin icon over the `Nothing open` heading | Keep: drawn on the Direction sheet, with Solway for the state title | Icon tile over heading |
| `apps/slides/src/editor/Inspector.tsx:281` | A 48 px strip of icons over labels | Keep: the board's decision ("icon over label") | Icon over label |
| `apps/pdf/src/shell/Tools.tsx:35`, `apps/pdf/src/shell/SidePanel.tsx:47`, `developer/apps/rest-api-client/src/components/Sidebar.tsx:30` | `border-l` or `border-r` on a full-height panel | Keep: a panel divider, not a card's accent stripe | Side border |
| `apps/pdf/src/organize/OrganizeView.tsx:349`, `apps/pdf/src/panels/ThumbnailsPanel.tsx:85` | `motion-safe:animate-pulse` on a thumbnail that is still rendering | Keep: a skeleton, reduced-motion safe | Pulsing |
| `apps/pdf/src/reader/PageView.tsx:133` | `shadow-md ring-1` on a page | Keep: a white page on the desk needs an edge, and it is the document, not chrome | Border and shadow |
| `apps/slides/src/editor/Rail.tsx:62` | A 24 px gradient mask at the phone filmstrip's foot | Keep: critique issue 7 asked for exactly this | Gradient |
| `apps/pdf/src/editor/PageAnnotateLayer.tsx:244` | A red 20 px `×` badge with `shadow-md` on the selected mark | Keep: the delete affordance, in the error colour | Invented affordance |
| `games/apps/minesweeper/src/Minesweeper.tsx:87` | `"×"`, `"★"`, `"☺"` for the face; suit glyphs in `Solitaire.tsx:22` | Keep: the games' own pictures, as in the originals, not icons for controls | Emoji as icons |

Searched and not found: gradient text, glows, a violet or indigo palette, eyebrow chips, numbered section labels, bounce
easing, all-caps body text, cards in cards, and no emoji used as an icon. Title case: only product and format names.

## Owner calls

1. **Curly quotes and apostrophes.** Curly double quotes: 12 lines in 6 files (`Bookmarks.tsx` 6, `Todo.tsx` 2, and
   one each in `useReaderController.ts`, `EditorProvider.tsx`, `RepoBar.tsx`, `interpolate.ts`). Curly apostrophes: 4
   lines in 3 files; straight apostrophes: 6 lines in 5 files (`dwg.ts:35,39`, `OrganizeView.tsx:152`, `xlsxScan.ts:191`,
   `RestApiClient.tsx:432`, `developer/os/descriptor.template.json:5`); CAD and Sheets use straight double quotes. The
   skill's pattern 19 says straight; this app's twins draw no quotes, so the estate-wide ruling on the other apps' boards
   (typographic, in every line) is the only precedent.
   - Keep curly where it is, and make the six straight apostrophes curly so one set remains.
   - Go straight everywhere, as the skill says (the same edit touches 16 lines, and no test asserts them).
   - Recommendation: keep curly, as ruled estate-wide.
2. **PDF's feature list under the empty state** (`EmptyState.tsx:36,40,44`): `Full-text search with jump-to-match`,
   `Thumbnails &amp; outline navigation`, `Selectable, copyable text`. The board's PDF empty state has the sentence and
   the button, not this list. It is three claims in a row (patterns 27, 10).
   - Keep the list as built.
   - Delete it, matching the board.
   - Recommendation: delete. The sentence above it already says "read, search"; the list drops three facts.
3. **Colour or color, and other spellings.** The board approves "Colour" and "Font colour", and CAD's Layers dialog says
   "Colour" (`LayerDialog.tsx:125`) beside "Gray" (`:36`), but its command prompts say `Enter color number`
   (`registry.ts:108`) and the keyword is `Color`. The descriptors say "organise" (`os/descriptor.template.json:115`) and
   "organisers" (`accessories/os/descriptor.template.json:5`) against "organize" (`:44`), and the UI says "Organize".
   - Keep both: AutoCAD's keyword is typed, and the prompts copy it.
   - Move the free text (`registry.ts:108,138,222`) to "colour" and leave the keyword.
   - Recommendation: keep; the two spellings sit in different surfaces.
4. **Collections or saved requests** (REST client). `Sidebar.tsx:48` heads the list "Collections", while its empty
   state, the errors and the bring-in notice say "saved requests" (`Sidebar.tsx:50`, `RestApiClient.tsx:300`).
   - Keep: "Collections" is a familiar word from other REST clients.
   - Rename the heading and `Save to collection` to "Saved requests"; moves several strings and their tests.
   - Recommendation: keep.
5. **Engine messages shown as written.** A too-long form value shows `Forms.set: text field "name" holds at most 5
   characters` (from `packages/pdfcore-engine/src/adapters/pdf-lib/forms.ts:170`) through `FormsPanel.tsx:98`, with the method name in front.
   - Keep: the engine's messages stay in one form for every caller.
   - Drop the `Forms.set: ` prefix from the messages the panel can reach. `packages/pdfcore-engine/src/__tests__/forms.test.ts:193`
     matches only the tail, so it would still pass.
   - Recommendation: drop the prefix; a person typing too many characters should not read a method name.
6. **Font-size readout blank** (`Editor.tsx:776`). `"—"` fills the 24 px cell in Slides' inspector when no size
   applies. A word would not fit; empty text would.
   - Keep the em dash.
   - Show nothing.
   - Recommendation: show nothing.
7. **Uppercase, tracked section heads** (look): `GitGui.tsx:654`, `RepoBar.tsx:134`, `Sidebar.tsx:133`, `Todo.tsx:452`,
   `LayerDialog.tsx:116`. Slides and PDF, which the board drew, use sentence-case heads.
   - Keep: the case is set in CSS, which the brief leaves alone, and each is a column or section head.
   - Move them to sentence case with the board's weight.
   - Recommendation: keep.
8. **Two names for the same two apps** (pattern 11). The marketplace lists `Git` and `REST Client`
   (`developer/os/descriptor.template.json:21,42`); the group's description on line 5 says "Git GUI and the REST API
   Client".
   - Keep: marketplace names are short, and the descriptor ids are what the OS pins.
   - Name them the same everywhere.
   - Recommendation: keep. The descriptor names are the OS's ids for the catalog, and moving them is a catalog change.

## Found while reading

No pattern, outside the counts: `developer/apps/rest-api-client/src/lib/environments.ts:69` says "use Bearer-style
header", with no article.

## What the pass would do

- **Files.** `registry.ts`, `useCadFile.tsx`, `geom/edit.ts` (CAD), `FormsPanel.tsx`, `OrganizeView.tsx`,
  `PageAnnotateLayer.tsx`, `Pdf.tsx` (PDF), `GitGui.tsx`, `RestApiClient.tsx`, `Sidebar.tsx`, `Minesweeper.tsx`, and the
  Games and Developer `descriptor.template.json` files.
  Owner calls 1 to 8, if taken, add the files in each row.
- **Tests and selectors.** Searched with `grep -F` for each today cell: every `*.test.*` file, the Playwright specs in
  `tools/browser/`, `tools/` and `README.md`. Nothing asserts on the 16 strings; `README.md:23` echoes the Klondike
  line without the dash. Call 5 would touch `packages/pdfcore-engine/src/__tests__/forms.test.ts`, which matches the tail only.
- **Descriptors.** Shipping a description is a commit here, then an OS commit that copies the file and moves the pin
  (`os/README.md`).
- **Deploy.** None here. The imbatranimOS desktop builds this repo with `npm ci` and `npm run build:os`, so the pass
  reaches the desktop when its catalog moves to the new commit (`wiki/status.md`).
- **Size.** Sonnet, one commit for the Change rows, a second for any owner call taken. `npm run check` once at the end.
