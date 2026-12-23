import { describe, it, expect, vi } from "vitest";
import { PDFDocument, PDFName, PDFRawStream, PDFDict } from "pdf-lib";
import { loadPdf } from "../index.node.js";
import { getPdfjs, withPdfjsDoc } from "../adapters/pdfjs/document.js";
import type { PdfBytes, Rect } from "../api/types.js";

const NAMES = "Ștefan Țăran, Timișoara";
const MEETING =
  "The meeting moves to Thursday at ten, in the small room upstairs";
const CLICK_BOX: Rect = [40, 300, 220, 344];

interface DrawnLine {
  text: string;
  font: string;
  size: number;
  /** From the left edge of the box, at the size it is drawn. */
  right: number;
  baseline: number;
}

interface Glyph {
  unicode: string;
  width: number;
}

/** What pdf.js draws for the notes and fields of a page: the glyphs themselves, not the notes' /Contents. */
async function drawn(bytes: PdfBytes, page = 1): Promise<DrawnLine[]> {
  const { OPS } = await getPdfjs();
  return withPdfjsDoc(bytes, async (doc) => {
    const { fnArray, argsArray } = await (
      await doc.getPage(page)
    ).getOperatorList();
    const lines: DrawnLine[] = [];
    let font = "";
    let size = 0;
    let leading = 0;
    let x = 0;
    let y = 0;
    fnArray.forEach((fn, i) => {
      const args = argsArray[i] as unknown[];
      if (fn === OPS.beginText) {
        x = 0;
        y = 0;
      } else if (fn === OPS.setFont) {
        font = String(args[0]);
        size = Number(args[1]);
      } else if (fn === OPS.setLeading) {
        leading = Math.abs(Number(args[0]));
      } else if (fn === OPS.moveText) {
        x += Number(args[0]);
        y += Number(args[1]);
      } else if (fn === OPS.nextLine) {
        y -= leading;
      } else if (fn === OPS.showText) {
        const glyphs = (args[0] as (Glyph | number)[]).filter(
          (g): g is Glyph => typeof g === "object" && g !== null,
        );
        const width = glyphs.reduce((sum, g) => sum + g.width, 0);
        lines.push({
          text: glyphs.map((g) => g.unicode).join(""),
          font,
          size,
          right: x + (width / 1000) * size,
          baseline: y,
        });
      }
    });
    return lines;
  });
}

const textOf = (lines: DrawnLine[]): string[] => lines.map((l) => l.text);

async function blankPage(height = 400): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([400, height]);
  return doc.save();
}

async function formPage(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const form = doc.getForm();
  const at = (y: number, height = 20) => ({ x: 40, y, width: 200, height });
  form.createTextField("name").addToPage(page, at(340));
  form.createTextField("town").addToPage(page, at(300));
  const county = form.createDropdown("county");
  county.addToPage(page, at(260));
  county.addOptions(["Timiș", "Cluj", "東京"]);
  const days = form.createOptionList("days");
  days.addToPage(page, at(200, 40));
  days.addOptions(["joi", "sâmbătă"]);
  const cities = form.createOptionList("cities");
  cities.addToPage(page, at(150, 40));
  cities.addOptions(["Cluj", "東京"]);
  return doc.save({ updateFieldAppearances: false });
}

/** A field with a value and no appearance, as some programs leave it for the viewer to draw. */
async function neverDrawnField(value: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const name = doc.getForm().createTextField("name");
  name.addToPage(doc.addPage([400, 400]), { x: 40, y: 340 });
  name.setText(value);
  for (const widget of name.acroField.getWidgets()) {
    widget.dict.delete(PDFName.of("AP"));
  }
  return doc.save({ updateFieldAppearances: false });
}

/** The sizes in bytes of the font files inside a PDF. */
async function embeddedFonts(bytes: PdfBytes): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  const sizes: number[] = [];
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    const file = object.lookup(PDFName.of("FontFile2"));
    if (file instanceof PDFRawStream) sizes.push(file.contents.length);
  }
  return sizes;
}

async function savedBox(
  text: string,
  rect: Rect = CLICK_BOX,
  pageHeight = 400,
): Promise<{ bytes: PdfBytes; lines: DrawnLine[]; rect: Rect }> {
  const doc = await loadPdf(await blankPage(pageHeight));
  doc.annotate.add({ type: "freeText", page: 1, rect, text, fontSize: 12 });
  const bytes = await doc.save();
  const [box] = (await loadPdf(bytes)).annotate.list(1);
  if (box?.type !== "freeText") throw new Error("the text box was not saved");
  return { bytes, lines: await drawn(bytes), rect: box.rect };
}

describe("text typed in a box is drawn whole", () => {
  it("draws Western European letters with plain Helvetica, and embeds no font", async () => {
    const { bytes, lines } = await savedBox("café, naïve, Köln, 5 €");
    expect(textOf(lines)).toEqual(["café, naïve, Köln, 5 €"]);
    expect(await embeddedFonts(bytes)).toEqual([]);
  });

  it("draws the other letters with a small part of Liberation Sans", async () => {
    const { bytes, lines } = await savedBox(NAMES);
    expect(textOf(lines)).toEqual([NAMES]);
    const fonts = await embeddedFonts(bytes);
    expect(fonts).toHaveLength(1);
    expect(fonts[0]).toBeLessThan(20_000);
  });

  it.each([
    ["Romanian, small and capital", "șțăîâ ȘȚĂÎÂ"],
    ["Greek and Cyrillic", "Αθήνα Київ"],
    ["letters typed as a base and a mark", "Ștefan".normalize("NFD")],
    ["brackets and backslashes", "smile :) done\\path (ș)"],
  ])("draws %s", async (_name, text) => {
    const { lines } = await savedBox(text);
    expect(textOf(lines)).toEqual([text.normalize("NFC")]);
  });

  it("wraps a sentence at the width of the box, between words", async () => {
    const { lines, rect } = await savedBox(MEETING);
    expect(textOf(lines)).toEqual([
      "The meeting moves to Thursday",
      "at ten, in the small room upstairs",
    ]);
    for (const line of lines) expect(line.right).toBeLessThanOrEqual(220);
    expect(rect).toEqual(CLICK_BOX);
  });

  it("wraps text in Liberation Sans at the same width", async () => {
    const { lines } = await savedBox("Ședința se mută joi la ora zece, sus");
    expect(textOf(lines)).toEqual(["Ședința se mută joi la ora zece,", "sus"]);
    for (const line of lines) expect(line.right).toBeLessThanOrEqual(220);
  });

  it("breaks inside a word only when the word alone is too wide", async () => {
    const { lines } = await savedBox("so WWWWWWWWWWWWWWWWWWWW it is");
    // A W is 944 thousandths of 12 pt: 15 of them are 169.9 pt, and 16 don't fit in 176.
    expect(textOf(lines)).toEqual(["so", "W".repeat(15), "WWWWW it is"]);
  });

  it("keeps typed line breaks and empty lines", async () => {
    const { lines } = await savedBox("one\n\ntwo\r\nthree");
    expect(textOf(lines).filter((t) => t !== "")).toEqual([
      "one",
      "two",
      "three",
    ]);
    const [one, two, three] = lines.filter((l) => l.text !== "");
    expect(one!.baseline - two!.baseline).toBeCloseTo(28.8, 1);
    expect(two!.baseline - three!.baseline).toBeCloseTo(14.4, 1);
  });

  it("draws a tab as four spaces", async () => {
    const { lines } = await savedBox("a\tș");
    expect(textOf(lines)).toEqual(["a    ș"]);
  });

  it("grows a box downwards until its lines fit", async () => {
    const { lines, rect } = await savedBox("1\n2\n3\n4\n5\n6");
    expect(textOf(lines)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect([rect[0], rect[2], rect[3]]).toEqual([40, 220, 344]);
    // The sixth baseline is 12 + 5 x 14.4 = 84 pt under the top edge, and a letter goes 2.5 pt lower.
    expect(lines[5]!.baseline).toBeCloseTo(260, 1);
    expect(rect[1]).toBeCloseTo(257.5, 0);
  });

  it("measures with the right font when nobody loaded it before the save", async () => {
    vi.resetModules();
    const engine = await import("../index.node.js");
    const doc = await engine.loadPdf(await blankPage());
    // Twice as wide as an average letter: three lines by that measure, which would fit.
    const text = Array.from({ length: 12 }, () => "ЩЩЩЩЩ").join(" ");
    doc.annotate.add({ type: "freeText", page: 1, rect: CLICK_BOX, text });
    const bytes = await doc.save();
    const lines = await drawn(bytes);
    expect(textOf(lines).join(" ")).toBe(text);
    for (const line of lines) expect(line.right).toBeLessThanOrEqual(220);
    const [box] = (await engine.loadPdf(bytes)).annotate.list(1);
    const [, bottom] = (box as { rect: Rect }).rect;
    expect(lines.length).toBeGreaterThan(3);
    expect(bottom).toBeLessThan(lines.at(-1)!.baseline);
  });

  it("moves a box up when growing would take it off the page", async () => {
    const { lines, rect } = await savedBox(
      "1\n2\n3\n4\n5\n6",
      [40, 6, 220, 50],
    );
    expect(rect[1]).toBeCloseTo(0, 5);
    expect(rect[3]).toBeCloseTo(86.5, 0);
    expect(lines[5]!.baseline).toBeGreaterThan(2);
    expect(lines[0]!.baseline).toBeLessThan(rect[3]);
  });

  it("tells the grown box to the screen before the save", async () => {
    const doc = await loadPdf(await blankPage());
    doc.annotate.add({
      type: "freeText",
      page: 1,
      rect: CLICK_BOX,
      text: "1\n2\n3\n4\n5\n6",
      fontSize: 12,
    });
    expect(doc.annotate.list(1)[0]).toMatchObject({
      rect: [40, expect.closeTo(257.5, 0), 220, 344],
    });
  });

  it("shows an empty square for a letter no font here has, and still saves", async () => {
    const { lines } = await savedBox("sold 完 today");
    expect(textOf(lines)).toEqual(["sold □ today"]);
  });
});

describe("a second save with new letters", () => {
  it("draws both texts, each with its own letters", async () => {
    const doc = await loadPdf(await blankPage());
    const box = (y: number, text: string) =>
      doc.annotate.add({
        type: "freeText",
        page: 1,
        rect: [40, y, 360, y + 40],
        text,
      });
    box(340, NAMES);
    await doc.save();
    box(280, "Київ, Łódź, Αθήνα");
    await doc.save();
    box(220, "Đorđe");
    const bytes = await doc.save();
    expect(textOf(await drawn(bytes))).toEqual([
      NAMES,
      "Київ, Łódź, Αθήνα",
      "Đorđe",
    ]);
  });

  it("draws a field changed again after a save", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Ștefan");
    await doc.save();
    doc.forms.set("name", "Łukasz");
    const bytes = await doc.save();
    expect(textOf(await drawn(bytes))).toContain("Łukasz");
    expect(textOf(await drawn(bytes))).not.toContain("Ștefan");
  });

  it("puts no second font in the file when nothing new was typed", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Ștefan");
    const first = await doc.save();
    const second = await doc.save();
    expect(await embeddedFonts(first)).toHaveLength(1);
    expect(await embeddedFonts(second)).toHaveLength(1);
    expect(second.length).toBeLessThan(first.length + 100);
  });
});

describe("text typed in a form field is drawn whole", () => {
  it("saves a Romanian name, draws it, and opens again with it", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Ștefan Țăran");
    doc.forms.set("town", "Köln");
    const bytes = await doc.save();
    expect(textOf(await drawn(bytes))).toEqual(
      expect.arrayContaining(["Ștefan Țăran", "Köln"]),
    );
    const reopened = await loadPdf(bytes);
    expect(reopened.forms.get("name")?.value).toBe("Ștefan Țăran");
    expect(reopened.forms.get("town")?.value).toBe("Köln");
  });

  it("embeds no font when Helvetica can write every value", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Café Zoë, 5 €");
    expect(await embeddedFonts(await doc.save())).toEqual([]);
  });

  it("shares one font between a text box and a field of the same save", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Ștefan");
    doc.annotate.add({
      type: "freeText",
      page: 1,
      rect: [40, 40, 220, 84],
      text: "Țăran",
    });
    const bytes = await doc.save();
    expect(await embeddedFonts(bytes)).toHaveLength(1);
    expect(textOf(await drawn(bytes))).toEqual(
      expect.arrayContaining(["Ștefan", "Țăran"]),
    );
  });

  it("draws a chosen option and a list of options that Helvetica can't write", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("county", "Timiș");
    doc.forms.set("days", ["joi"]);
    const lines = textOf(await drawn(await doc.save()));
    expect(lines).toEqual(expect.arrayContaining(["Timiș", "joi", "sâmbătă"]));
  });

  it("saves a pasted value with tabs and line separators", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "a\tb\u2028ș");
    const bytes = await doc.save();
    expect(textOf(await drawn(bytes))).toContain("a    b    ș");
  });

  it("writes a name typed as base letters and marks", async () => {
    const doc = await loadPdf(await formPage());
    doc.forms.set("name", "Ștefan Țăran".normalize("NFD"));
    const bytes = await doc.save();
    expect(textOf(await drawn(bytes))).toContain("Ștefan Țăran");
  });

  it.each([[undefined], [["name"]]])(
    "draws a value from the file that was never drawn when the form is flattened (%s)",
    async (names) => {
      const doc = await loadPdf(await neverDrawnField("Ștefan Țăran"));
      doc.forms.flatten(names);
      const bytes = await doc.save();
      expect(textOf(await drawn(bytes))).toEqual(["Ștefan Țăran"]);
      expect((await loadPdf(bytes)).forms.list()).toEqual([]);
    },
  );
});

describe("a letter no font here has", () => {
  it.each([
    ["an emoji", "name", "Ana 👩‍🌾", "👩‍🌾"],
    ["a Chinese letter", "name", "東京", "東"],
    [
      "a Hebrew letter, which this module can't put in order",
      "name",
      "שלום",
      "ש",
    ],
    ["a character that can't be seen", "name", "a\u0007b", "U+0007"],
    ["a chosen option", "county", "東京", "東"],
  ])(
    "refuses %s when it is set, by name",
    async (_name, field, value, letter) => {
      const doc = await loadPdf(await formPage());
      doc.forms.set("town", "Timișoara");
      expect(() => doc.forms.set(field, value)).toThrow(`“${letter}”`);
      const bytes = await doc.save();
      const reopened = await loadPdf(bytes);
      expect(reopened.forms.get("town")?.value).toBe("Timișoara");
      expect(reopened.forms.get(field)?.value).toBe("");
    },
  );

  it("refuses a choice in a list that would draw such an option", async () => {
    const doc = await loadPdf(await formPage());
    expect(() => doc.forms.set("cities", ["Cluj"])).toThrow("“東”");
    await expect(doc.save()).resolves.toBeInstanceOf(Uint8Array);
  });

  it("flattens a form whose undrawable value was just replaced", async () => {
    const doc = await loadPdf(await neverDrawnField("東京"));
    doc.forms.set("name", "Tokyo");
    doc.forms.flatten();
    expect(textOf(await drawn(await doc.save()))).toEqual(["Tokyo"]);
  });

  it("refuses to flatten a value it would have to draw, and the next save works", async () => {
    const doc = await loadPdf(await neverDrawnField("東京"));
    expect(() => doc.forms.flatten()).toThrow("“東”");
    const bytes = await doc.save();
    expect((await loadPdf(bytes)).forms.get("name")?.value).toBe("東京");
  });
});
