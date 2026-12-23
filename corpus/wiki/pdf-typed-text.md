---
summary: How @pdfcore/engine draws the text a person types on a PDF, in text boxes and form fields — plain Helvetica when it can write the text, else a subset of Liberation Sans 2.1.5 loaded on first need; one font per save and why; how lines wrap and a box grows, the same on the screen and in the file; which letters are refused and how; the known gaps (rotated pages, a file's own text boxes).
updated: 2026-12-23
---

# Typed text on a PDF

`adapters/pdf-lib/text-font.ts`, since 2026-12-23. Text boxes and form fields
use the same rules.

- **Helvetica when it can write the text**, with `/WinAnsiEncoding`. The file
  carries no font, so é, ö, î, â and € cost nothing.
- **Liberation Sans 2.1.5 for any other text**, in `packages/pdfcore-engine/fonts/`
  with its licence. Its letters are as wide as Helvetica's. A saved file gets the
  letters it uses, 7 to 9 KB. The app names the file with `setTextFontSource`
  (`reader/pdfjs.ts`), and Node reads it from the package.
- **Nothing of it loads with the window.** The font (411 KB) and
  `@pdf-lib/fontkit` (835 KB, its own chunk) are fetched on the first text that
  Helvetica can't write: on Add for a text box, on the save for a field.
- **One font per save, not per document.** pdf-lib writes an embedded font at the
  save. Letters added to it afterwards break the next save, so a later save that
  needs the font embeds its own. A save with nothing new adds nothing: `forms.ts`
  remembers what it wrote.
- **Lines** break at the width of the box minus 2 pt on each side, between words,
  and inside a word only when it is wider than the box. `layoutTextBox` gives the
  lines to the writer and to the mark on the screen, so both break alike.
- **A box grows** downwards until its lines fit, and upwards once it reaches the
  bottom of the page. `annotate.add` does it, so the screen has it before a save.
- **A letter that can't be drawn is refused when it is typed** and named: in the
  Forms panel's error line, or as a notification with the entry left open. The
  letters are a list of ranges in the module, compared with the font by a test.
  Hebrew is in the font and left out: nothing here orders a right-to-left line.
  A choice list is refused when any of its options has such a letter, because
  pdf-lib draws them all. Flattening is refused when it would have to draw one.
- **In the engine's own API** `annotate.add` takes any text. A letter that can't
  be drawn becomes □, and `/Contents` keeps what was typed.

The font is imported with `?url&no-inline`. Without `no-inline`, library mode puts
it, base64, in the reader's chunk.

## Known gaps

- **A text box on a rotated page** (`/Rotate` 90, 180 or 270) is written along the
  page's own axes, so it reads sideways or upside down. The screen shows the same.
- **A text box read from a file** loses its font size: `rawToSpec` doesn't read
  `/DA`, so one that is changed is drawn again at 12. The app has no way to change
  one yet.
