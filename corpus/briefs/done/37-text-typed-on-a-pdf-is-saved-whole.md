# Task 37: Text typed on a PDF is saved whole

**Depends on:** none.

**Builder:** Opus: a font inside the file and the wrapping of lines, checked in two PDF readers.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

Text typed on a PDF comes out broken in the saved file. In a text box "café" becomes "cafØ", the letters ă, ș, ț and î
disappear, and a sentence longer than the box is cut off at its edge. In a form it is worse: one name with ș or ț
stops the whole file from being saved.

Seen on 2026-12-23 in the running app and with the engine's own code, drawn by pdf.js and by poppler:

- `freeText` "café, naïve, Köln, 5 €" is drawn as "cafØ, na ve, K ln, 5 ‹".
- "Ștefan vine în joi, Bucătărie" is drawn as " tefan vine  n joi, Buc t rie".
- "The meeting moves to Thursday at ten, in the small room upstairs", in the 180 by 44 box a click makes, is cut at
  the edge of the box, after "Thursday a". Before the save the letters are right and the text wraps on the screen, but
  there too the box hides the lines that don't fit.
- A form field set to "Ștefan Țăran", in the running app: "Save failed", with `WinAnsi cannot encode "Ș" (0x0218)`. It
  fails again on every try, so no other change in the file can be saved until the letter is gone.

Two places are at fault:

- `packages/pdfcore-engine/src/adapters/native/annotate.ts:259-278` writes the text byte by byte with a Helvetica that
  names no encoding, one `Tj` per typed line. The tests pass because they read the note's text back and never look at
  what is drawn.
- `packages/pdfcore-engine/src/adapters/pdf-lib/forms.ts:88-100` draws every field with pdf-lib's default font, which
  has only the Western European letters.

## Decisions

All settled. None is open.

- **Plain Helvetica stays for text it can write.** It gets `/Encoding /WinAnsiEncoding`, and the text is encoded with
  pdf-lib's font instead of by hand. That alone brings back é, ö, î, â and €, and the file doesn't grow.
- **Anything else is drawn with Liberation Sans 2.1.5, embedded as a subset.** It has the letter widths of Helvetica,
  and Latin, Greek and Cyrillic letters. The file is 411 KB under the SIL Open Font License, and it goes into the
  engine's package with its licence text. In a trial it added 7 KB to a saved file, and poppler drew and read back
  "Ștefan Țăran" in a field and on the page.
- **Not the copy that `pdfjs-dist` ships.** That one is an older version under the GPL version 2.
- **Embedding needs `@pdf-lib/fontkit`** 1.1.1, MIT, pinned exactly in the engine. It is about 700 KB, so it and the
  font load with `import()` and a fetch only when a text needs them.
- **The app tells the engine where the font is**, the way `setPdfjsWasmUrl` tells it where the decoders are. It is one
  asset of the built app, fetched when needed. In Node the tests read it from the package.
- **Lines wrap at the width of the box**, measured with the font that draws them, and break inside a word only when
  the word alone is too wide.
- **A box whose lines don't fit grows downwards** until they do, on the screen when the text is added and in the file.
  Nothing typed is cut.
- **A letter that Liberation Sans doesn't have**, an emoji or a Chinese one, is refused when it is typed, and the
  message names it. In a form it shows in the panel's error line, like any refused value. For a text box it is a
  notification, and the entry stays open. Saving never fails because of a letter.
- **The letters the font has are a short list of ranges in the module**, because `forms.set` answers at once and can't
  wait for the font. A test compares the list with the font file.

## Files you OWN

- `packages/pdfcore-engine/src/adapters/native/annotate.ts`, `packages/pdfcore-engine/src/adapters/pdf-lib/forms.ts`,
  `packages/pdfcore-engine/src/adapters/pdf-lib/annotate.ts`, one new module for the text font, and the tests
- `packages/pdfcore-engine/package.json` and the lock file
- `packages/shared/src/build/`, only if the build doesn't carry the font as an ordinary asset
- `apps/pdf/src/reader/pdfjs.ts`, and `commitEntry` and the text box's mark in
  `apps/pdf/src/editor/PageAnnotateLayer.tsx`
- `THIRD-PARTY-NOTICES.md` for the font's licence, `corpus/wiki/pdf.md`

## Files you must NOT touch

- The reader's rendering, the signature code

## What to do

1. Write failing tests. For the drawing, read the text back from the saved page's appearance with pdf.js, not from the
   note's `/Contents`.
2. Write the font module: is WinAnsi enough, which font, encode, measure, embed once per document.
3. Use it for text boxes, with the wrapping and the growing box, and in `Forms.commit`.
4. Refuse a letter neither font has in `forms.set` and in `commitEntry`.
5. Save twice in a row with new letters the second time, and check that both texts are drawn.
6. Build the app and check that the font and fontkit are in files of their own that load only when needed.

## Acceptance

- "café, naïve, Köln, 5 €" and "Ștefan Țăran, Timișoara" are drawn whole in the saved file, by pdf.js and by one other
  reader.
- The meeting sentence is drawn whole, on more than one line.
- A form with "Ștefan Țăran" in a field saves, and opens again with that value.
- A file where nobody typed such letters is saved without an embedded font.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-23, in the commit whose subject ends in (brief 37). `adapters/pdf-lib/text-font.ts` chooses the font,
measures, wraps and embeds; `annotate.ts` and `forms.ts` draw with it, and the mark on the screen shows the same lines.
[pdf-typed-text.md](../../wiki/pdf-typed-text.md) has the rules.

Different from the brief, or decided while building:

- **One font per save, not per document.** pdf-lib can't add letters to a font it has already written: with one font for
  the document, the second save with new letters failed in the tests. Two saves with such letters add two small fonts,
  and a save with nothing new adds none.
- **A box that reaches the bottom of the page grows upwards**, or the page's edge would have cut the text.
- **Hebrew is refused too.** Liberation Sans has the letters, but nothing here puts a right-to-left line in order.
- **A list field is refused when any of its options has a letter that can't be drawn**, because pdf-lib draws them all. So
  is flattening a value that was never drawn and can't be.
- **The engine's own `annotate.add` still takes any letter**, as an older test asks, and draws □ for one it can't write.
- **`packages/shared/src/build/` has no new plugin.** Vite's `?url&no-inline` ships the font as an ordinary asset; only a
  test was added there.
- The place of the font is set by `setTextFontSource` in `browser/pdf-worker.ts`, because the first page may not load
  pdf-lib. That file wasn't in the brief's list.
- One older test changed: it asked that a Japanese value fail at the save, and now asks that it is refused when set.

The font is the file of the upstream release 2.1.5 (410,712 bytes, sha256 `76d04c18…`). fontkit is 835 KB in the build.
Neither loads until a text needs it.

The engine's tests came first: 28 of the first 30 failed on the old code. The other two, and the later ones, were
seen to fail with a rule broken; 42 breaks in all, each caught. Walked in headless Chromium: text boxes in Romanian, Greek
and Cyrillic, a form field, a refused emoji, a box at the foot of the page, and a second save with new letters. pdf.js and
poppler read every letter back, and the pictures of the pages were looked at.

**Checks run:** `npm run check:fast`, the tests of `apps/pdf`, the engine and the build; `npm run check`, exit 0.
**Checks skipped:** a walk in the OS; Acrobat, which isn't at hand.
**Owner steps:** the apps' release.
