# README images

How each image was made, so the next refresh is a re-run. Take an image again when the app it shows changes.

| File | Shows | How to reach that state | Viewport | Data | Taken |
| --- | --- | --- | --- | --- | --- |
| docs.webp | Docs with `garden-plan.docx` | File Manager → Documents → double-click the file, wait for the window, screenshot the window element | 1440×900 @2x, window at its default size | `demo-docs.py` | 2026-12-25 |
| sheets.webp | Sheets with `garden-harvest.xlsx`, totals computed | same, with that file | 1440×900 @2x | `demo-docs.py` | 2026-12-25 |
| slides.webp | Slides with `garden-season.pptx` on its title slide | same, with that file | 1440×900 @2x | `demo-docs.py` | 2026-12-25 |
| pdf.webp | PDF with `garden-plan.pdf` | same, with that file | 1440×900 @2x | `demo-docs.py`, PDF from LibreOffice | 2026-12-25 |
| cad.webp | CAD with `apartment.dxf`, in the OS's dark mode | same, with that file, after switching the OS to dark (below) | 1440×900 @2x | `apps/cad/fixtures/apartment.dxf` | 2026-12-25 |
| git.webp | Git with a small repository open and one changed file selected | Open a repository → Projects → garden-planner → Select this folder, click `src/beds.ts` | 1440×900 @2x, window 1300×520 | the repository below | 2026-12-25 |
| rest-client.webp | REST Client with an answer | dismiss the hint, `https://example.org/`, the header `Accept: text/html`, Send | 1440×900 @2x, cropped to 900 px high | example.org | 2026-12-25 |
| solitaire.webp | Solitaire after 12 moves | draw from the stock and double-click what can go home | 1440×900 @2x, cropped to 900 px high | a random deal | 2026-12-25 |
| todo.webp | Todo with five tasks, one done and one starred | type each task and press Enter | 1440×900 @2x | invented tasks | 2026-12-25 |

## 2026-12-25

The OS ran in its production container, as its own [shots.md](https://github.com/gandolh/ImbatranimOS/blob/main/docs/images/shots.md) describes, with `MARKETPLACE_ALLOW_LOCAL_REPOS=true`. All four groups came from this repo at `ca34e59`, following [os/README.md](../../os/README.md#installing-from-a-local-checkout):

1. `npm run prebuilt -- <group>` for `office`, `games`, `accessories` and `developer`.
2. A clone of the repo and `dist/prebuilt` copied into the container's home, and a small file server inside the container on `127.0.0.1:6199` for the archives.
3. Each group's `os/descriptor.template.json` with `source.repo` `file:///home/imbatranim/.fixtures/apps`, `source.ref` at the full commit, and `build.prebuilt` with the archive's address, SHA-256 and commit, copied over the container's `/app/marketplace/<id>.json`.
4. `POST /api/marketplace/apps/<id>/install` for each. The four took 7 seconds.
5. The demo documents and `apartment.dxf` in `~/Documents`, owned by the OS user. For Git, a repository `~/Projects/garden-planner` with three commits by `Demo <demo@example.com>`, then a change to `src/beds.ts` and a new `notes.md`.

CAD was taken in dark mode, as below.

## 2026-12-07

The OS ran on the host, as imbatranimOS's own [shots.md](https://github.com/gandolh/ImbatranimOS/blob/main/docs/images/shots.md) describes for 2026-12-06 (a Linux user named `imbatranim` in a mount namespace, the backend from `apps/backend/dist`, Vite in `apps/core` on 6161), with `MARKETPLACE_ALLOW_LOCAL_REPOS=true` added to the backend's environment. Office came from this repo at `3ba3d3e`:

- `npm run prebuilt -- office` wrote the archive, served from `dist/prebuilt` with `python3 -m http.server 6199 --bind 127.0.0.1`. With local repos allowed the OS accepts a `prebuilt.url` on `http://127.0.0.1`. Building Office on the machine instead is killed by the OS's 1 GiB cap.
- The descriptor was `os/descriptor.template.json` with `source.repo` `file:///home/imbatranim/fixtures/apps` at the full commit, `build.prebuilt` as the script printed it with that URL, and `server.install` `["npm", "ci", "--omit=dev", "--workspace=server"]` (the OS refuses a published build without it). It went over the OS checkout's `marketplace/imbatranim-office.json` for the run, and the committed file was restored after.
- `POST /api/marketplace/apps/imbatranim-office/install`, then `GET /api/marketplace` until `installed` shows. It took about 5 s.
- The OS passes only `PATH`, `LANG`, `LC_ALL` and `TZ` to an install step, so behind a TLS-inspecting proxy the server's `npm ci` fails with `SELF_SIGNED_CERT_IN_CHAIN`. A `cafile=` line in the Node install's global `npmrc` (`<prefix>/etc/npmrc`) fixed it, and was removed after.
- File Manager was opened from Start (search "Files", Enter), then Documents, then a double-click on the file. 14 s later the `[data-app-id^="office-"]` window was screenshotted.
- The other four show the OS's default look, Apricot light; the 2026-10-31 images showed the look from before the redesign.
- CAD's canvas follows the OS theme. On the light canvas the drawing's yellow labels and cyan dimensions are hard to read, so CAD was taken in dark mode: `PUT /api/prefs` with the key `imbatranimos:appearance` and `{"state":{"theme":"apricot","mode":"dark","modePreference":"dark","accents":{"apricot":"apricot","classic":"crimson"}},"version":1}`, then the same with `light` after.

## Setup (2026-10-31)

The windows come from a local imbatranimOS with this repo installed from a checkout at `440c510`, as [os/README.md](../../os/README.md#installing-from-a-local-checkout) describes: a `file://` descriptor and `MARKETPLACE_ALLOW_LOCAL_REPOS=true`. On 2026-10-31 the OS ran on the host instead of its container, as a Linux user named `imbatranim`; the files were the same either way.

1. `python3 docs/images/demo-docs.py /tmp/office-demo`, then copy the four files and `apps/cad/fixtures/apartment.dxf` into `~/Documents` of the OS user.
2. Settings → Marketplace → Office → Install, and wait for the build.
3. For each file: close every window, open File Manager, open Documents, double-click the file, wait about 12 seconds for the app and the suite's server, and screenshot the `[data-app-id^="office-"]` window element with Playwright.
4. Convert: `ffmpeg -i shot.png -c:v libwebp -quality 82 <app>.webp`.

Each image was checked for personal data: the documents are made up, and no window shows a user name.
