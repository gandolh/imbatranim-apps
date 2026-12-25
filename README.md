# imbatranim-apps

Eleven apps for [ImbatranimOS](https://github.com/gandolh/ImbatranimOS), a small Linux computer whose screen is a browser tab: an office suite with CAD, two games, a to-do list, bookmarks, a Git window and a client for web APIs.

<p align="center">
  <img src="docs/images/docs.webp" width="100%" alt="Docs with a Word document open, titled Community garden plan: a table of beds, crops and sowing weeks and a list of tasks, under a toolbar with zoom, font, size and styles">
</p>

**Status:** Personal project, in use on its owner's machine. All eleven apps are built, and the Marketplace of ImbatranimOS installs them. The [status page](corpus/wiki/status.md) says what was built when, and what still waits for a release.

## What it does

They install in four groups from the OS's Marketplace, and open in its windows with its buttons and colours.

| Group | App | What it's for |
| --- | --- | --- |
| Office | Docs | Word documents (`.docx`) |
| | Sheets | Spreadsheets (`.xlsx`, `.xlsm`, `.csv`) with formulas. Old `.xls` files and `.ods` are refused by name |
| | Slides | PowerPoint decks (`.pptx`): edit and present |
| | PDF | Read, annotate, fill in, sign, and reorder pages |
| | CAD | 2D plans in DXF, with a command line, snapping and layers. Opens DWG too |
| Games | Minesweeper | Flags, chords, and a best time per difficulty |
| | Solitaire | Klondike, draw one or three, with unlimited undo |
| Accessories | Todo | Lists of tasks with due dates |
| | Bookmarks | Links in folders, with import from your browser |
| Developer | Git | A repository's changes, history, branches and stashes |
| | REST Client | Send web requests and keep them in collections |

Files are opened and saved on your own machine, and no other service sees them. The apps don't run alone: they borrow the desktop's React and its buttons and dialogs.

## Screenshots

| Sheets | Slides |
| --- | --- |
| ![Sheets: a harvest table by bed and month, with totals that the app computed](docs/images/sheets.webp) | ![Slides: a deck of three slides, with the title slide Spring at the garden open](docs/images/slides.webp) |
| **PDF** | **CAD, in dark mode** |
| ![PDF: the garden plan with page thumbnails on the left, and Annotate, Sign and Organize on the right](docs/images/pdf.webp) | ![CAD: the plan of a one-bedroom apartment with room areas and dimensions, tools above and a command line below](docs/images/cad.webp) |
| **Git** | **REST Client** |
| ![Git: two changed files on the left, and the change to one of them side by side on the right](docs/images/git.webp) | ![REST Client: a GET request to example.org, answered with 200 and a short HTML page](docs/images/rest-client.webp) |
| **Solitaire** | **Todo** |
| ![Solitaire after a few moves, with two aces home](docs/images/solitaire.webp) | <img src="docs/images/todo.webp" width="260" alt="Todo: five tasks, one done and one starred"> |

The documents and the tasks are invented. [How each picture was made](docs/images/shots.md).

## How it works

```mermaid
flowchart LR
  catalog["Marketplace entry<br/>one fixed commit"] --> build["The OS fetches the code<br/>and builds the group"]
  build --> window["Each app opens<br/>in an OS window"]
  window -->|DWG only| server["Office's small server"]
```

A group is built on the machine that installs it. Each app is one React component, and the desktop lends it React and the shared parts, so an app is small and looks like the rest. Office brings a server (Fastify) for the one job that a browser can't do, turning DWG into DXF. [The wiki's architecture page](corpus/wiki/architecture.md) has the details.

## Run it locally

You need Node 26 or later.

```bash
npm ci
npm test
npm run build:os
```

That builds Office into `dist/os`. For another group, add its name: `npm run build:os --workspace=games`, `accessories` or `developer`.

There is no page to open, since the apps only run inside the desktop. [os/README.md](os/README.md#installing-from-a-local-checkout) says how to install your checkout in an ImbatranimOS on your computer, and [docs/getting-started.md](docs/getting-started.md) has the other checks.

## Project layout

| Path | What lives there |
| --- | --- |
| `apps/` | The Office apps: `docs`, `sheets`, `slides`, `pdf`, `cad` |
| `games/`, `accessories/`, `developer/` | The other groups, each with its apps and its Marketplace entry |
| `packages/shared/` | The build, shared types, and what the tests use in place of the OS |
| `packages/pdfcore-engine/` | The engine of the PDF app |
| `server/` | Office's server |
| `os/` | Office's Marketplace entry |
| `vendor/imbatranim-ui/` | A copy of the desktop's buttons and dialogs, to build against |
| `corpus/` | The project's wiki and work log |

## Docs

- [docs/](docs/README.md): building and checking, and the main flows as charts
- [os/README.md](os/README.md): the Marketplace entry, and installing from a checkout
- [corpus/index.md](corpus/index.md): decisions, status and history
- [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md): the notices of code translated from other projects

## License

[AGPL-3.0-only](LICENSE), the same as ImbatranimOS.
