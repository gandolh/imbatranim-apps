# imbatranim-apps

The apps that install on the imbatranimOS desktop, in groups (Office, Games,
Accessories, Developer), and the small server some of them use. Read
[corpus/index.md](corpus/index.md) first.

## Commands

- `npm run check`: typecheck, lint, format check, conventions, tests. Run it
  before every hand-back.
- `npm run check` keeps going after a failing step and prints one line per step,
  then the end of each failure. The whole output stays in
  `node_modules/.cache/check/last.log`, so read that log rather than running the
  gate again. While you work, `npm run check:fast` and any test file you touched
  are enough; run the full gate once, after your last change.
- `npm run check:fast`: the typecheck, then ESLint on the changed files. The
  Stop hook runs it.
- `npx vitest run <file>`: one test file.
- `npm run format`: Prettier writes every file it covers (Markdown stays out).
- `npm run build:os`: the Office group into `dist/os`. The other groups build
  with `npm run build:os -w games`, `-w accessories` and `-w developer`.
- `npm run kit:sync -- <os-checkout> <commit>`: moves the kit snapshot to an
  imbatranimOS commit. Add `--check` to compare without writing.
- `npm run house-style:sync -- --check`: is the copy in `vendor/house-style/`
  still the commit in its header.

## Places that mislead

- There is no dev server. An app renders only inside an OS window; tests render
  it against a fake system handle.
- `vendor/imbatranim-ui/` is the OS's kit, byte for byte, and
  `vendor/house-style/` is the house copy. Never edit either. A kit change or a
  reformat in imbatranimOS arrives through `kit:sync`.
- Relative imports keep their `.ts` suffix: the server runs under Node's type
  stripping with no build, and the build resolves them the same way.
- `apps/pdf/src/App.test.tsx`'s `beforeAll` warms the engine and pdf.js's
  first parse, and its first test waits for the text layer. Don't raise its
  timeout; if it times out again, find the cold path it missed.
- Univer runs without a browser through `@univerjs/preset-sheets-node-core`,
  enough to see what the formula engine does. It needs `opentype.js` stubbed
  and runs in one thread; the app runs it in a worker.
- ExcelJS drops `customHeight` and `zeroHeight` of `sheetFormatPr`, a formula
  under a link, and a grouped row that has neither cells nor a height. A
  `custom` field on a cell, a row, a column or a sheet does survive Univer's
  `save()`; clearing a cell removes that cell's.
- ExcelJS writes no link that has empty text and gives every column a width of
  9, so a fixture needs real words, and a test for "no width" never triggers.
- Vite's first start on a Sheets page of your own reloads it and breaks the
  formula worker: load the page twice before you look.
- The desktop starts the server with `node server/src/server.ts`; that path is
  in `os/descriptor.template.json`, `server/package.json` and `osBuild.test.ts`.
- In Sheets the style of a whole row or column sits in `rowData` and
  `columnData` under `custom.style`, not `s`: a test that reads `s` there gets
  `undefined`.

## Hard rules

- **AGPL-3.0-only, TypeScript only.** No compiled binaries, no prebuilt
  artifacts committed. WebAssembly only from a pinned npm package.
- **No CI.** Don't add GitHub Actions, runners or other GitHub-specific
  automation. Checks run locally.
- **Exact version pins.** Never `npm update`; the shared modules stay at the
  versions the OS resolves at the kit snapshot's commit.
- **Builders commit locally.** Pushing is the controller's job, after a secret scan.
- **Deploys are the OS's.** It builds this repo with `npm ci` and `npm run
  build:os`; nothing here deploys.

## brief-board

Brief progress goes on brief-board. Run `brief-board guide` before you
start or resume a brief, and follow it.
