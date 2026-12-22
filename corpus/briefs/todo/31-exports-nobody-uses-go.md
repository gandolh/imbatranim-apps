# Task 31: Exports nobody uses go

**Depends on:** none.

**Builder:** Sonnet: deletions with a check after each.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Eighteen exported names appear nowhere but in their own file, half of them small geometry helpers in CAD. They go.

Found on 2026-12-22 by listing every export and searching the repo for its name, tests included:

- `apps/cad/src/engine/geom/seg.ts`: `segStart`, `segEnd`, `segLength`, `tangentAt`, `arcBulge`, `subSeg`
- `apps/cad/src/engine/geom/vec.ts`: `lerp`, `rotateAbout`, `tolFor`
- `apps/cad/src/engine/model/types.ts`: `EntityKind`
- `apps/slides/src/engine/model.ts`: `findModel`, `imagePartOf`
- `apps/slides/src/view/textEditing.ts`: `runColor`
- `accessories/apps/bookmarks/src/queries/bookmarksQueries.ts`: `peekGroups`
- `accessories/apps/todo/src/queries/todosQueries.ts`: `useRenameListMutation`
- `developer/apps/rest-api-client/src/lib/environments.ts`: `newEnvironment`
- `developer/apps/rest-api-client/src/lib/ui.ts`: `headersToRecord`
- `packages/pdfcore-engine/src/adapters/pdfjs/document.ts`: `loadPdfjsDocument`

## Decisions

All settled. None is open.

- **Delete the code, or only the word `export`** where the same file uses the name.
- **`useRenameListMutation` is looked at first:** if Todo has no way to rename a list, that goes into the outcome note
  as a question for the owner.

## Files you OWN

- The files above

## Files you must NOT touch

- Any vendored folder

## What to do

1. For each name, search the whole repo again, then delete.
2. Follow what becomes unused because of it, one level down.

## Acceptance

- None of the names is left, except where the file itself uses it.
- `npm run check` exits 0. Nothing to deploy on its own.
