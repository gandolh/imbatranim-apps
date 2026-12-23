import {
  StandardFontEmbedder,
  StandardFonts,
  type PDFDocument,
  type PDFFont,
  type PDFHexString,
  type PDFRef,
} from "pdf-lib";
import type { Font } from "@pdf-lib/fontkit";
import { PdfEngineError } from "../../api/errors.js";
import { textFontSource } from "../../browser/pdf-worker.js";

/**
 * The font of the text a person types on a PDF: Helvetica, which no file has
 * to carry, for text it can write, and Liberation Sans, whose letters are as
 * wide, for any other. The second one is loaded on the first text that needs
 * it, and a file gets only the letters it uses.
 */

/** Both edges of a text box keep this many points free. */
export const TEXT_BOX_PADDING = 2;
/** From one line of a text box to the next, in font sizes. */
export const TEXT_BOX_LEADING = 1.2;
/** How far a letter goes under its line, in font sizes: Liberation Sans's descent. */
const DESCENT = 0.212;

/**
 * The characters of Liberation Sans 2.1.5, as ranges of hexadecimal code
 * points: `forms.set` answers at once and can't wait for the font. Its Hebrew
 * is left out, because nothing here puts a line in right-to-left order.
 */
const LIBERATION_RANGES = `
  20-7E A0-36F 374-375 37A-37E 384-38A 38C 38E-3A1 3A3-3CE 3D0-513 51A-51D
  1D00-1DCA 1DFE-1E9B 1E9E 1EA0-1EF9 1F00-1F15 1F18-1F1D 1F20-1F45 1F48-1F4D
  1F50-1F57 1F59 1F5B 1F5D 1F5F-1F7D 1F80-1FB4 1FB6-1FC4 1FC6-1FD3 1FD6-1FDB
  1FDD-1FEF 1FF2-1FF4 1FF6-1FFE 2000-2010 2012-2022 2026 202A-2030 2032-2034
  2039-203A 203C 203E 2044 205E 206A-206F 2074-2079 207F-2089 2090-2094
  20A0-20B5 20BF 20F0 2105 2113 2116-2117 2122 2126 212E 214D-214E 2153-2154
  215B-215E 2184 2190-2195 21A8 21D4 2202 2206 220F 2211-2212 2215 2219-221A
  221E-221F 2229 222B 2248 2260-2262 2264-2265 2302 2310 2320-2321 2500 2502
  250C 2510 2514 2518 251C 2524 252C 2534 253C 2550-256C 2580 2584 2588 258C
  2590-2593 25A0-25A1 25AA-25AC 25B2 25BA 25BC 25C4 25CA-25CC 25CF-25D9 25E6
  263A-263C 263F-2647 2660 2663 2665-2666 2669-266C 266F 2C60-2C6D 2C71-2C77
  2E17 A717-A721 A788-A78C FB01-FB02 FE20-FE23 FFFC`
  .trim()
  .split(/\s+/)
  .map((range) => {
    const [from = 0, to = from] = range.split("-").map((n) => parseInt(n, 16));
    return { from, to };
  });

/** Drawn for a letter that neither font has, in a text that `assertDrawable` never saw. */
const EMPTY_SQUARE = "□";
/** Counted for a letter whose font isn't loaded yet, in font sizes. */
const AVERAGE_WIDTH = 0.556;
const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;
const LAYOUT_CHARACTERS = /[\t-\r\u0085\u2028\u2029]/g;

const seenLetters = new Intl.Segmenter();

const helvetica = StandardFontEmbedder.for(
  StandardFonts.Helvetica as unknown as Parameters<
    typeof StandardFontEmbedder.for
  >[0],
);

interface Liberation {
  bytes: Uint8Array;
  font: Font;
  fontkit: Parameters<PDFDocument["registerFontkit"]>[0];
}

let liberation: Liberation | undefined;

const codeOf = (letter: string): number => letter.codePointAt(0) ?? 0;

function helveticaWrites(text: string): boolean {
  return [...text.replace(LAYOUT_CHARACTERS, " ")].every((letter) =>
    helvetica.encoding.canEncodeUnicodeCodePoint(codeOf(letter)),
  );
}

function hasLetter(letter: string): boolean {
  const code = codeOf(letter);
  return LIBERATION_RANGES.some(({ from, to }) => code >= from && code <= to);
}

/** The first letter of a text that neither font can draw, as a person sees it. */
function undrawableLetter(text: string): string | undefined {
  const drawn = text.normalize("NFC").replace(LAYOUT_CHARACTERS, " ");
  for (const { segment } of seenLetters.segment(drawn)) {
    const missing = [...segment].find((letter) => !hasLetter(letter));
    if (missing === undefined) continue;
    return /^\p{C}$/u.test(segment)
      ? `U+${codeOf(missing).toString(16).toUpperCase().padStart(4, "0")}`
      : segment;
  }
  return undefined;
}

/** Refuses a text with a letter that can't be drawn, and names the letter. */
export function assertDrawable(text: string): void {
  const letter = undrawableLetter(text);
  if (letter === undefined) return;
  throw new PdfEngineError(
    `“${letter}” can't be written on a PDF here: only Latin, Greek and Cyrillic letters and common signs can.`,
  );
}

/** Loads Liberation Sans if the text needs it. */
export async function loadTextFont(text: string): Promise<void> {
  if (liberation || helveticaWrites(text)) return;
  try {
    const [bytes, module] = await Promise.all([
      readLiberation(),
      import("@pdf-lib/fontkit"),
    ]);
    const fontkit = module.default as unknown as Liberation["fontkit"] & {
      create(data: Uint8Array): Font;
    };
    liberation = { bytes, font: fontkit.create(bytes), fontkit };
  } catch (err) {
    throw new PdfEngineError(
      `The font for “${text.trim().slice(0, 20)}” could not be loaded (${err instanceof Error ? err.message : String(err)}). Check the connection and try again.`,
    );
  }
}

async function readLiberation(): Promise<Uint8Array> {
  const source = textFontSource();
  if (source === undefined) throw new Error("no font is set");
  if (typeof source === "function") return source();
  const response = await fetch(source);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Gets ready for `layoutTextBox`: the text is measured with the font that draws it. */
export async function loadTextBoxFont(text: string): Promise<void> {
  await loadTextFont(text.normalize("NFC"));
}

/** Refuses a text that a box can't draw, and loads the font for one that it can. */
export async function prepareTextBox(text: string): Promise<void> {
  assertDrawable(text);
  await loadTextBoxFont(text);
}

/** The width of a text at size 1, with the font that draws `whole`. */
function measureFor(whole: string): (text: string) => number {
  const loaded = helveticaWrites(whole) ? undefined : liberation?.font;
  const widthOf = (letter: string): number => {
    if (loaded) {
      const glyph = loaded.glyphForCodePoint(codeOf(letter));
      return glyph.advanceWidth / loaded.unitsPerEm;
    }
    return helveticaWrites(letter)
      ? helvetica.widthOfTextAtSize(letter, 1)
      : AVERAGE_WIDTH;
  };
  return (text) => [...text].reduce((sum, letter) => sum + widthOf(letter), 0);
}

function wrapLine(
  text: string,
  max: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  let width = 0;
  const add = (part: string) => {
    line += part;
    width += measure(part);
  };
  const next = () => {
    if (line.trim()) lines.push(line.trimEnd());
    line = "";
    width = 0;
  };
  for (const word of text.match(/[^ ]+ *| +/g) ?? []) {
    const wordWidth = measure(word.trimEnd());
    if (width + wordWidth > max) next();
    if (wordWidth <= max) {
      add(word);
      continue;
    }
    for (const letter of word.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []) {
      if (width + measure(letter.trimEnd()) > max) next();
      add(letter);
    }
  }
  lines.push(line.trimEnd());
  return lines;
}

/** The lines a text box draws, and the height they take from its top edge. */
export function layoutTextBox(
  text: string,
  boxWidth: number,
  fontSize: number,
): { lines: string[]; height: number } {
  const max = (boxWidth - 2 * TEXT_BOX_PADDING) / fontSize;
  const typed = text
    .normalize("NFC")
    .split(LINE_BREAK)
    .map((line) =>
      [...line.replace(LAYOUT_CHARACTERS, "    ")]
        .map((letter) => (hasLetter(letter) ? letter : EMPTY_SQUARE))
        .join(""),
    );
  const measure = measureFor(typed.join(""));
  const lines = typed.flatMap((line) => wrapLine(line, max, measure));
  const height =
    fontSize * (1 + (lines.length - 1) * TEXT_BOX_LEADING + DESCENT);
  return { lines, height };
}

export interface BoxFont {
  name: string;
  /** For the `Font` resources of the appearance. */
  resource: PDFRef | Record<string, string>;
  encode(line: string): PDFHexString;
}

/** The font that draws all the lines of a text box. */
export async function boxFont(
  pdf: PDFDocument,
  lines: string[],
): Promise<BoxFont> {
  const embedded = await embeddedFontFor(pdf, lines.join(""));
  if (embedded) {
    return {
      name: "LiberationSans",
      resource: embedded.ref,
      encode: (line) => embedded.encodeText(line),
    };
  }
  return {
    name: "Helv",
    resource: {
      Type: "Font",
      Subtype: "Type1",
      BaseFont: "Helvetica",
      Encoding: "WinAnsiEncoding",
    },
    encode: (line) => helvetica.encodeText(line),
  };
}

const embeddedFonts = new WeakMap<PDFDocument, PDFFont>();

/**
 * Liberation Sans in this document, or nothing when Helvetica can write the
 * text. pdf-lib writes an embedded font at the save and can't add letters to
 * it afterwards, so all the texts of one save share a font and the next save
 * that needs one gets its own.
 */
export async function embeddedFontFor(
  pdf: PDFDocument,
  text: string,
): Promise<PDFFont | undefined> {
  if (helveticaWrites(text)) return undefined;
  await loadTextFont(text);
  if (!liberation) return undefined;
  const current = embeddedFonts.get(pdf);
  if (current && !pdf.context.lookup(current.ref)) return current;
  pdf.registerFontkit(liberation.fontkit);
  const font = await pdf.embedFont(liberation.bytes, { subset: true });
  embeddedFonts.set(pdf, font);
  return font;
}
