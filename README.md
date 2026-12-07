# imbatranim-apps

The apps installed on imbatranimOS, grouped by kind. Each group installs together from the OS's Marketplace and its apps open in OS windows with the desktop's own buttons, dialogs and theme. Four groups so far:

- **Office** (the repo was imbatranim-office until 2026-11-06): Docs, Sheets, Slides, PDF and CAD.
- **Games** (2026-11-06): Minesweeper and Solitaire, which used to be built into the OS.
- **Accessories** (2026-11-09): Todo and Bookmarks, which used to be built into the OS. Each keeps its data as JSON files in its own data folder.
- **Developer** (2026-11-09): Git GUI and the REST API Client, which used to be built into the OS. Git itself and the request proxy stay the OS's services; the apps are the screens on top.

<p align="center">
  <img src="docs/images/docs.webp" width="100%" alt="Docs in an imbatranimOS window: a Word document titled Community garden plan, with a table of beds, crops and sowing weeks and a list of tasks, under a Save bar and a toolbar with zoom, font, size, bold, italic, colours, links, images, tables and lists, and a word count at the bottom">
</p>

**Status:** Personal project. All eleven apps are built. The office apps were walked inside the OS on 2026-10-28, where they replaced its old built-in Docs, Sheets, Slides and PDF. A redesign on 2026-11-15 put each app's tools beside the page, and on 2026-11-17 every app was made to fit a phone. imbatranimOS's catalog installs all four groups from the 2026-11-19 commit, which has both. Since 2026-11-24 a group can also install from a published build archive instead of building on the machine; no archive is published yet. It is not published to npm and runs only inside imbatranimOS. The images show `main` on 2026-12-07.

## What it does

- **Docs** edits Word documents (`.docx`) on SuperDoc.
- **Sheets** edits spreadsheets (`.xlsx`, `.xlsm`, `.csv`) on Univer, with formulas computed in a worker. It refuses `.xls` and `.ods` by name rather than open them empty.
- **Slides** opens, edits and presents PowerPoint decks (`.pptx`).
- **PDF** reads, annotates, fills in, signs and reorganises PDF documents.
- **CAD** draws 2D plans with a command line, object snaps and layers, reads and writes DXF, and opens DWG through the suite's server.
- **Minesweeper** keeps best times per difficulty, with flags and chords. **Solitaire** is Klondike, draw 1 or 3, with unlimited undo.
- **Todo** keeps lists of tasks and **Bookmarks** keeps saved links, each as JSON files in its own data folder.
- **Git GUI** shows a repository's changes and diffs, its history, branches and stashes, over the OS's Git service. The **REST API Client** sends requests through the OS's proxy and keeps them in collections.

Editing runs in the browser, inside the OS window, so files never leave the machine the OS runs on. It is not a standalone web office: the apps need the desktop's React and UI kit, which the OS lends them at runtime.

## Screenshots

| Sheets                                                                                                                                     | Slides                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Sheets: a harvest table by bed and month with a bold blue header row and a totals row whose sums are computed, under Start, Formulas and Data tabs](docs/images/sheets.webp)  | ![Slides: a three-slide deck, the title slide Spring at the garden open between the slide list and a tool column with Insert, Slide, Text and Shape](docs/images/slides.webp)                                                                   |
| **PDF**                                                                                                                                    | **CAD**                                                                                                                                                                                   |
| ![PDF: the garden plan as a PDF, with page thumbnails, an outline and forms on the left and Annotate, Sign and Organize in a tool column on the right](docs/images/pdf.webp) | ![CAD in the OS's dark mode: a one-bedroom apartment plan in DXF with room areas, dimensions and a room schedule, on a dark canvas with the drawing tools above and a command line below](docs/images/cad.webp) |

## How it works

Each app exports one React component. `npm run build:os` bundles a group's apps into its `dist/os` with React, React DOM and `@imbatranim/ui` left external, so the desktop renders each app with its own instances. Office's apps are workspace packages under `apps/`, built from the repo root. Every other group is one workspace folder (`games/`, `accessories/`, `developer/`) that the OS installs and builds on its own, `npm ci --workspace=games` then `npm run build:os --workspace=games`, so installing Games doesn't pull Office's dependencies. A small Fastify server, which the OS starts when an app first asks for it, does one-off jobs that cannot run in the browser, such as turning a DWG into DXF. More in the [wiki's architecture page](corpus/wiki/architecture.md).

```mermaid
flowchart LR
  catalog["OS catalog entry<br/>pinned commit"] --> build["OS clones and runs<br/>npm ci, npm run build:os"]
  build --> dist["dist/os<br/>one bundle per app"]
  dist --> window["OS window renders App<br/>with the desktop's React and kit"]
  window -->|DWG only| server["suite server<br/>server/src"]
```

## Run it locally

Requires Node 24.14.1 or later and npm 11.11 or later.

```bash
npm ci
npm test               # vitest across the apps, the shared package and the server
npm run typecheck
npm run build:os       # writes dist/os, what the OS's Marketplace installs for Office
npm run build:os --workspace=games   # writes games/dist/os, the Games group
npm run build:os --workspace=accessories   # writes accessories/dist/os, the Accessories group
npm run build:os --workspace=developer     # writes developer/dist/os, the Developer group
```

To try the apps, install the suite into an imbatranimOS you run locally from a commit of your checkout: [os/README.md](os/README.md#installing-from-a-local-checkout). More in [docs/getting-started.md](docs/getting-started.md).

## Project layout

| Path                       | What lives there                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `apps/`                    | One package per app: `docs`, `sheets`, `slides`, `pdf`, `cad`                        |
| `games/`                   | The Games group: `apps/minesweeper`, `apps/solitaire`, its descriptor template       |
| `accessories/`             | The Accessories group: `apps/todo`, `apps/bookmarks`, its descriptor template        |
| `developer/`               | The Developer group: `apps/git-gui`, `apps/rest-api-client`, its descriptor template |
| `packages/shared/`         | The OS build, the externals plugin, shared types and a fake system for tests         |
| `packages/pdfcore-engine/` | The PDF engine the PDF app uses                                                      |
| `server/`                  | The suite's Fastify server: health and the DWG to DXF converter                      |
| `vendor/imbatranim-ui/`    | The snapshot of the desktop's UI kit the apps build against (`npm run kit:sync`)     |
| `os/`                      | Office's descriptor template, and how to install a group from a checkout             |
| `corpus/`                  | The project wiki: decisions, status and the briefs                                   |

## Docs

- [docs/](docs/README.md): setup and how the images here were made
- [os/README.md](os/README.md): the OS descriptor and a local install
- Project wiki: [corpus/](corpus/index.md) for decisions, status and the work log
- [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md): the notices of code translated from other projects

## License

[AGPL-3.0-only](LICENSE), the same as imbatranimOS.
