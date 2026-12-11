# Task 22: Unslop the UI text and look

**Depends on:** brief 20 (its findings: [wiki/ai-tells.md](../../wiki/ai-tells.md)).

**Builder:** Sonnet. Mechanical string and class edits from a table, and a descriptor pin in the OS.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Promoted from [the todo](../../todos/unslop-the-ui.md) on 2026-12-11.

## Context

Brief 20 listed 16 word rows and two look rows, each with a proposed fix. The owner said on 2026-12-09 "Go with
recommended for all of them", so this brief applies the rows and takes the page's recommendation on each of its eight
owner calls. A visual change to anything the approved design draws stays an owner call.

## Decisions

All settled, none open.

- **The 16 word rows and the two look rows** apply as the todo's tables give them (the note popover takes
  `shadow-(--k-shadow-menu)`, the drop overlay loses `backdrop-blur-sm`). The edit.ts message becomes `The offset
  radius would be zero or less.`; the one test that matches the old words (`geom/edit.test.ts`) moves with it. The
  todo said nothing asserts on it; that was wrong for this string.
- **Owner call 1, taken as recommended:** keep curly quotes; the straight apostrophes become curly (`cad/shell/dwg.ts`
  two lines, `OrganizeView.tsx` title, `xlsxScan.ts`, `RestApiClient.tsx`, the Developer descriptor line 5).
- **Owner call 2, taken:** delete PDF's three-line feature list under the empty state. The board's empty state has only
  the sentence and the button, so this moves the code toward the approved design.
- **Owner call 5, taken:** drop the `Forms.set: ` prefix from the engine's `Forms.set` messages and capitalise what now
  starts each message. `forms.test.ts` matches only tails.
- **Owner call 6, taken:** Slides' font-size readout shows nothing when no size applies.
- **Owner calls 3, 4, 7, 8, kept as recommended:** no change.
- **Descriptors.** The Games and Developer descriptor edits reach the desktop only through an OS commit that copies each
  file and moves the pin (`os/README.md`). The OS steps are a copy and a pin move, so the builder makes that OS commit
  (version bump per the OS's `CLAUDE.md`, `check:fast`). The OS's full check, the deploy and the rollout are the owner's.

## Steps

1. Re-check each quoted text against the source (a row already changed is noted and skipped), then make the edits above.
2. Run the tests of the changed files, then `npm run check` once.
3. One commit here; then the OS commit.

## Files you OWN

The files named in the todo's tables, `apps/slides/src/editor/Editor.tsx`, `apps/pdf/src/app/EmptyState.tsx`,
`apps/sheets/src/engine/xlsxScan.ts`, `apps/cad/src/shell/dwg.ts`, `forms.ts` in the PDF engine, the Developer
descriptor template, and in the OS repo `marketplace/games.json` and `marketplace/developer.json`.

## Acceptance

- Each of the todo's rows reads as proposed; `npm run check` passes.
- The OS's two catalog files carry the new descriptions and `source.ref` at the apps commit.

## Owner steps

Run the OS's full check, then deploy the OS from vps-deploy: `node cli.ts imbatranim-os server`.

## Outcome

Done 2026-12-11, apps commit `afd1bcc`. The 16 word rows and the two PDF look rows are applied, plus owner calls 1, 2, 5
and 6. Tests that matched the old words moved: `edit.test.ts`, CAD `App.test.tsx` (two curly apostrophes), Sheets
`fidelity.test.ts`. The font-size readout in Slides is now empty when no size applies. Calls 3, 4, 7 and 8 stay as they
were. No before/after shots: the browser tooling runs inside the OS desktop, so the two look rows rest on the class
diff. The OS commit moves the Games and Developer pins to `afd1bcc`; the pins skip every apps commit since the old pin
`58482b5`, so the owner reviews that range when the OS ships. Office and Accessories pins are untouched. The OS's full
check, the push and the deploy are the owner's.
