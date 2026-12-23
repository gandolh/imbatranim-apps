import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import fontkit from "@pdf-lib/fontkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const FONT = new URL("../../fonts/LiberationSans-Regular.ttf", import.meta.url);

describe("the letters that can be typed on a PDF", () => {
  it("are the letters of the font file, except Hebrew", async () => {
    const { assertDrawable } = await import("../adapters/pdf-lib/text-font.js");
    const font = fontkit.create(new Uint8Array(await readFile(FONT)));
    const hebrew = (code: number) =>
      (code >= 0x591 && code <= 0x5f4) || (code >= 0xfb1d && code <= 0xfb4f);
    const wrong: string[] = [];
    let typed = 0;
    for (let code = 0x20; code <= 0xffff; code++) {
      const layout = code === 0x85 || code === 0x2028 || code === 0x2029;
      if (layout || (code >= 0xd800 && code <= 0xdfff)) continue;
      const drawn = [...String.fromCodePoint(code).normalize("NFC")].map(
        (letter) => letter.codePointAt(0)!,
      );
      const inFont = drawn.every(
        (c) => font.hasGlyphForCodePoint(c) && !hebrew(c),
      );
      let accepted = true;
      try {
        assertDrawable(String.fromCodePoint(code));
      } catch {
        accepted = false;
      }
      if (accepted) typed++;
      if (accepted !== inFont) wrong.push(code.toString(16));
    }
    expect(wrong).toEqual([]);
    expect(typed).toBeGreaterThan(2000);
  });
});

describe("loading the font", () => {
  let server: Server;
  let url: string;
  let asked: number;
  let answer: number;

  beforeEach(async () => {
    vi.resetModules();
    asked = 0;
    answer = 200;
    const font = await readFile(FONT);
    server = createServer((_request, response) => {
      asked++;
      response.writeHead(answer).end(answer === 200 ? font : "");
    });
    await new Promise<void>((ready) =>
      server.listen(0, "127.0.0.1", () => ready()),
    );
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/font.ttf`;
  });

  afterEach(async () => {
    await new Promise((closed) => server.close(closed));
  });

  async function freshModule() {
    const { setTextFontSource } = await import("../browser/pdf-worker.js");
    setTextFontSource(url);
    return import("../adapters/pdf-lib/text-font.js");
  }

  it("fetches it once, on the first text that needs it", async () => {
    const { prepareTextBox } = await freshModule();
    await prepareTextBox("café, 5 €");
    expect(asked).toBe(0);
    await prepareTextBox("Ștefan");
    await prepareTextBox("Țăran");
    expect(asked).toBe(1);
  });

  it("says so when it can't be loaded, and tries again the next time", async () => {
    const { prepareTextBox, layoutTextBox } = await freshModule();
    answer = 503;
    await expect(prepareTextBox("Ștefan")).rejects.toThrow(
      "The font for “Ștefan” could not be loaded (HTTP 503)",
    );
    answer = 200;
    await prepareTextBox("Ștefan");
    expect(asked).toBe(2);
    expect(layoutTextBox("Ștefan", 180, 12).lines).toEqual(["Ștefan"]);
  });
});
