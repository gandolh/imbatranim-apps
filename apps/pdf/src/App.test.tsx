// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { PDFDocument, StandardFonts } from "pdf-lib";
import type { SystemHandle } from "@imbatranim/ui";
import { setTextFontSource } from "@pdfcore/engine/worker";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanupRendered,
  clickButton,
  createFakeSystem,
  fakeHost,
  renderWithSystem,
  settle,
} from "@imbatranim-office/shared/testing";
import { App } from "./App";

const events = vi.hoisted(() => ({ log: [] as string[], disposed: 0 }));

vi.mock("./reader/pdfjs", async () => {
  const { PDFDocument } = await import("pdf-lib");
  const sizesOf = async (bytes: Uint8Array) =>
    (await PDFDocument.load(bytes, { updateMetadata: false }))
      .getPages()
      .map((p) => ({ w: p.getWidth(), h: p.getHeight() }));

  class PageRender {
    readonly bytes: Uint8Array;
    constructor(bytes: Uint8Array) {
      this.bytes = bytes;
    }
    async pageCount() {
      return (await sizesOf(this.bytes)).length;
    }
    async viewport(page: number, opts?: { scale?: number }) {
      const s = (await sizesOf(this.bytes))[page - 1];
      const scale = opts?.scale ?? 1;
      return {
        width: s.w * scale,
        height: s.h * scale,
        pageWidth: s.w,
        pageHeight: s.h,
        scale,
        rotation: 0,
      };
    }
    async page(page: number, target: { width: number; height: number }, opts?: { scale?: number }) {
      const s = (await sizesOf(this.bytes))[page - 1];
      target.width = Math.ceil(s.w * (opts?.scale ?? 1));
      target.height = Math.ceil(s.h * (opts?.scale ?? 1));
      events.log.push(`draw ${page}`);
      return { width: target.width, height: target.height };
    }
    async pageSizes() {
      return sizesOf(this.bytes);
    }
    dispose() {
      events.disposed += 1;
    }
  }

  return {
    PageRender,
    warmUpPdfjs: async () => {
      events.log.push("warm up");
      return {};
    },
    async openFirstPage(bytes: Uint8Array) {
      const sizes = await sizesOf(bytes);
      events.log.push("pdf.js open");
      return { render: new PageRender(bytes), pageCount: sizes.length, size: sizes[0] };
    },
    readerPlatform: (first: PageRender) => ({
      name: "browser",
      createRender: (bytes: Uint8Array) => (bytes === first.bytes ? first : new PageRender(bytes)),
    }),
  };
});

vi.mock("pdfjs-dist", () => import("pdfjs-dist/legacy/build/pdf.mjs"));

vi.mock("./app/engine", async (importOriginal) => {
  const real = await importOriginal<typeof import("./app/engine")>();
  return {
    ...real,
    loadEngine: () => {
      events.log.push("engine");
      return real.loadEngine();
    },
  };
});

async function pdfBytes(pages = 3): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Fixture report");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Page ${i} of the quarterly report`, { x: 72, y: 700, size: 14, font });
  }
  const form = doc.getForm();
  const name = form.createTextField("applicant");
  name.addToPage(doc.getPage(0), { x: 72, y: 600, width: 200, height: 20 });
  const city = form.createTextField("city");
  city.setMaxLength(20);
  city.setText("Timisoara");
  city.addToPage(doc.getPage(0), { x: 72, y: 560, width: 200, height: 20 });
  return new Uint8Array(await doc.save());
}

const PATH = "Documents/report.pdf";
const opened = { root: "home", openPath: PATH };

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      cb: (entries: { isIntersecting: boolean }[]) => void;
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        this.cb = cb;
      }
      observe() {
        this.cb([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 500,
  });
  HTMLElement.prototype.scrollTo = function (this: HTMLElement, opts?: ScrollToOptions | number) {
    if (typeof opts === "object") this.scrollTop = opts.top ?? this.scrollTop;
  };
  HTMLElement.prototype.scrollBy = function (this: HTMLElement, opts?: ScrollToOptions | number) {
    if (typeof opts === "object") this.scrollTop += opts.top ?? 0;
  };
  HTMLElement.prototype.scrollIntoView = () => {};
});

beforeAll(async () => {
  const { PdfDoc } = await import("./app/engineModule");
  const doc = await PdfDoc.load(await pdfBytes(1));
  await doc.text.extract({ pages: [1] });
  doc.dispose();
});

beforeEach(() => {
  events.log = [];
  events.disposed = 0;
});

afterEach(() => {
  cleanupRendered();
  vi.restoreAllMocks();
});

async function until(ready: () => boolean, what: string) {
  for (let i = 0; i < 200; i++) {
    if (ready()) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function openDocument() {
  await until(() => {
    const search = document.querySelector<HTMLInputElement>('input[type="search"]');
    return !!search && !search.disabled;
  }, "the engine");
  await settle();
}

async function openForms(count: number): Promise<HTMLInputElement[]> {
  act(() => {
    [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
      .find((t) => t.textContent?.includes("Forms"))!
      .click();
  });
  const inputs = () => [...document.querySelectorAll<HTMLInputElement>('[role="tabpanel"] input')];
  await until(() => inputs().length >= count, "the form fields");
  return inputs();
}

function press(key: string, ctrlKey = true) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey, bubbles: true }));
  });
}

function buttonLabelled(label: string): HTMLButtonElement {
  const b = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (!b) throw new Error(`no button labelled "${label}"`);
  return b;
}

function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function recordingHandle(system: SystemHandle): { system: SystemHandle; used: Set<string> } {
  const used = new Set<string>();
  const proxy = new Proxy(system, {
    get(target, prop, receiver) {
      if (typeof prop === "string") used.add(prop);
      return Reflect.get(target, prop, receiver) as unknown;
    },
  });
  return { system: proxy, used };
}

describe("PDF, as a kit app", () => {
  it("draws the first page with pdf.js alone, and loads the engine only after it", async () => {
    const fake = createFakeSystem({
      appId: "office-pdf",
      files: { [`home:${PATH}`]: await pdfBytes() },
      intent: opened,
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-pdf" })} />, fake.system);
    await openDocument();

    expect(fake.fsCalls).toEqual([`readWithVersion home:${PATH}`]);
    const firstDraw = events.log.indexOf("draw 1");
    expect(firstDraw).toBeGreaterThan(events.log.indexOf("pdf.js open"));
    expect(events.log.indexOf("engine")).toBeGreaterThan(firstDraw);
    expect(fake.titles.at(-1)).toBe("report.pdf");
    expect(view.container.textContent).toContain("of 3");
    const search = view.container.querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(search.disabled).toBe(false);
    await until(() => !!view.container.querySelector(".pdfcore-text-layer span"), "the text layer");
    expect(view.container.querySelector(".pdfcore-text-layer span")?.textContent).toContain(
      "Page 1 of the quarterly report",
    );
    const save = [...view.container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Save");
    expect(save?.disabled).toBe(true);
  });

  it("starts pdf.js while the file is still being read", async () => {
    const fake = createFakeSystem({
      appId: "office-pdf",
      files: { [`home:${PATH}`]: await pdfBytes() },
      intent: opened,
    });
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const read = fake.system.fs.readWithVersion.bind(fake.system.fs);
    fake.system.fs.readWithVersion = async (root, path) => {
      events.log.push("read");
      await held;
      return read(root, path);
    };
    renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-pdf" })} />, fake.system);
    await settle();
    expect(events.log).toContain("read");
    expect(events.log).toContain("warm up");
    expect(events.log).not.toContain("pdf.js open");
    release();
    await openDocument();
    expect(events.log.indexOf("pdf.js open")).toBeGreaterThan(events.log.indexOf("warm up"));
  });

  it("writes nothing for Ctrl+S on an untouched document", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    const before = new Uint8Array(fake.files.get(`home:${PATH}`)!);
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    press("s");
    await settle();
    expect(fake.fsCalls).toEqual([`readWithVersion home:${PATH}`]);
    expect(fake.files.get(`home:${PATH}`)).toEqual(before);
  });

  it("fills a form field and saves over the file with the version it read; the other field keeps its value", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();

    const inputs = await openForms(2);
    expect(inputs).toHaveLength(2);
    expect(inputs[1].maxLength).toBe(20);
    expect(inputs[0].maxLength).toBe(-1);
    type(inputs[0], "Jane Q. Public");
    expect(fake.titles.at(-1)).toBe("report.pdf •");

    const upload = vi.spyOn(fake.system.fs, "upload");
    press("s");
    await until(() => fake.titles.at(-1) === "report.pdf", "the save");
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0].slice(0, 2)).toEqual(["home", PATH]);
    expect(upload.mock.calls[0][4]).toEqual({ expected: "v1" });
    expect(fake.titles.at(-1)).toBe("report.pdf");

    const saved = await PDFDocument.load(fake.files.get(`home:${PATH}`)!);
    const form = saved.getForm();
    expect(form.getTextField("applicant").getText()).toBe("Jane Q. Public");
    expect(form.getTextField("city").getText()).toBe("Timisoara");
    expect(saved.getPageCount()).toBe(3);
    expect(saved.getTitle()).toBe("Fixture report");
  });

  it("asks before saving over a file that changed on disk, and Cancel writes nothing", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    type((await openForms(2))[0], "Mine");
    const theirs = new TextEncoder().encode("theirs");
    await fake.system.fs.upload("home", PATH, theirs, "report.pdf");

    press("s");
    await until(() => !!document.querySelector('[role="dialog"]'), "the conflict dialog");
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("changed on disk since you opened it");
    clickButton("Cancel");
    await settle();
    expect(new TextDecoder().decode(fake.files.get(`home:${PATH}`))).toBe("theirs");
    expect(fake.titles.at(-1)).toBe("report.pdf •");
  });

  it("leaves the next document's version alone when a save of the one before ends late", async () => {
    const other = "Documents/other.pdf";
    const fake = createFakeSystem({
      files: { [`home:${PATH}`]: await pdfBytes(), [`home:${other}`]: await pdfBytes(2) },
      intent: opened,
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    type((await openForms(2))[0], "First");

    const upload = fake.system.fs.upload;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let started = false;
    fake.system.fs.upload = async (...args) => {
      started = true;
      await held;
      return upload(...args);
    };
    press("s");
    await until(() => started, "the upload");
    fake.system.fs.upload = upload;

    fake.answerOpen(() => ({ root: "home", path: other }));
    act(() => buttonLabelled("Open PDF").click());
    await settle();
    clickButton("Don't Save");
    await until(() => fake.titles.at(-1) === "other.pdf", "the second document");
    await openDocument();
    release();
    await settle();
    await settle();

    type((await openForms(2))[0], "Second");
    press("s");
    await until(
      () => fake.titles.at(-1) === "other.pdf" || !!document.querySelector('[role="dialog"]'),
      "the second save",
    );
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const saved = await PDFDocument.load(fake.files.get(`home:${other}`)!);
    expect(saved.getForm().getTextField("applicant").getText()).toBe("Second");
  });

  it("offers its own Open button that uses the OS's dialog, never a file input", async () => {
    const fake = createFakeSystem();
    const pickOpen = vi.spyOn(fake.system.fs, "pickOpen");
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    expect(view.container.textContent).toContain("Open a PDF");
    clickButton("Open a PDF");
    await settle();
    expect(pickOpen).toHaveBeenCalledWith({ extensions: ["pdf"] });
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it("steps zoom by 25% as PDF Viewer did, with the buttons and with + and -", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    const label = () => view.container.querySelector('[aria-live="polite"]')!.textContent;
    expect(label()).toBe("94%");
    act(() => buttonLabelled("Zoom in (+)").click());
    expect(label()).toBe("100%");
    press("+", false);
    expect(label()).toBe("125%");
    press("-", false);
    expect(label()).toBe("100%");
    act(() => buttonLabelled("Zoom out (−)").click());
    expect(label()).toBe("75%");
    act(() => buttonLabelled("Fit width").click());
    expect(label()).toBe("94%");
  });

  it("releases the pdf.js document when the window closes", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    const before = events.disposed;
    view.unmount();
    expect(events.disposed).toBeGreaterThan(before);
  });

  it("uses fs, intents and notify from the handle, and never shortcuts, http or schedule", async () => {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes() }, intent: opened });
    const recorded = recordingHandle(fake.system);
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, recorded.system);
    await openDocument();
    type((await openForms(2))[0], "x");
    press("f");
    press("s");
    await until(() => recorded.used.has("notify"), "the save notification");
    const always = ["protocolVersion", "appId", "windowId", "window", "appearance", "on"];
    const capabilities = [...recorded.used].filter((p) => !always.includes(p)).sort();
    expect(capabilities).toEqual(["fs", "intents", "notify"]);
  });
});

describe("text typed on the page", () => {
  const FONT = join(import.meta.dirname, "../../../packages/pdfcore-engine/fonts/LiberationSans-Regular.ttf");
  const MEETING = "The meeting moves to Thursday at ten, in the small room upstairs";

  beforeEach(() => setTextFontSource(async () => new Uint8Array(readFileSync(FONT))));

  async function openPage() {
    const fake = createFakeSystem({ files: { [`home:${PATH}`]: await pdfBytes(1) }, intent: opened });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openDocument();
    return fake;
  }

  const entryBox = () => document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Text…"]');
  const mark = () => document.querySelector("foreignObject");
  const layer = () => document.querySelector<SVGSVGElement>("svg.overflow-visible")!;
  const scale = () => Number(layer().getAttribute("width")) / 612;

  /** Drags a box of 180 by 44 points at the top left of the page, and types in it. */
  async function typeInBox(text: string) {
    const textBox = () => document.querySelector<HTMLElement>('[role="radio"][aria-label="Text box"]');
    if (!textBox()) clickButton("Annotate");
    await until(() => !!textBox(), "the annotate toolbar");
    act(() => textBox()!.click());
    await until(() => !!layer(), "the layer over the page");
    const at = { pointerdown: [40, 40], pointermove: [220, 84], pointerup: [220, 84] };
    for (const [name, [x, y]] of Object.entries(at)) {
      act(() => {
        layer().dispatchEvent(new MouseEvent(name, { bubbles: true, clientX: x * scale(), clientY: y * scale() }));
      });
    }
    retype(text);
  }

  function retype(text: string) {
    const box = entryBox()!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, text);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function savedBox(fake: ReturnType<typeof createFakeSystem>) {
    press("s");
    await until(() => fake.titles.at(-1) === "report.pdf", "the save");
    const { PdfDoc } = await import("./app/engineModule");
    const [box] = (await PdfDoc.load(new Uint8Array(fake.files.get(`home:${PATH}`)!))).annotate.list(1);
    return box;
  }

  // The font stays loaded after the first time, so the two tests about loading it come first.
  it("says that the font could not be loaded, and keeps the entry open", async () => {
    setTextFontSource(() => Promise.reject(new Error("HTTP 503")));
    const fake = await openPage();
    await typeInBox("Ștefan");
    clickButton("Add");
    await until(() => fake.notifications.length > 0, "the notification");
    expect(fake.notifications[0]).toMatchObject({ level: "error", title: "Text not added" });
    expect(fake.notifications[0].body).toContain("could not be loaded (HTTP 503)");
    expect(entryBox()?.value).toBe("Ștefan");
    expect(mark()).toBeNull();
  });

  it("adds the text once, and not at all when it was cancelled while the font loaded", async () => {
    let load: (() => void) | undefined;
    const waiting = new Promise<void>((resolve) => (load = resolve));
    setTextFontSource(async () => {
      await waiting;
      return new Uint8Array(readFileSync(FONT));
    });
    const fake = await openPage();
    await typeInBox("Ștefan");
    clickButton("Add");
    expect(entryBox()?.readOnly).toBe(true);
    clickButton("Cancel");
    load!();
    await settle();
    expect(mark()).toBeNull();
    expect(fake.titles.at(-1)).toBe("report.pdf");
    await typeInBox("Țăran");
    for (let twice = 0; twice < 2; twice++) {
      act(() => {
        entryBox()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
      });
    }
    await until(() => !!mark(), "the text on the page");
    await settle();
    expect(document.querySelectorAll("foreignObject")).toHaveLength(1);
  });

  it("shows the lines that the file will draw, and saves the text", async () => {
    const fake = await openPage();
    await typeInBox(MEETING);
    clickButton("Add");
    await until(() => !!mark(), "the text on the page");
    expect(entryBox()).toBeNull();
    expect(mark()!.textContent).toBe("The meeting moves to Thursday\nat ten, in the small room upstairs");
    expect(await savedBox(fake)).toMatchObject({ type: "freeText", text: MEETING });
  });

  it("makes the box longer on the screen until every line fits", async () => {
    const fake = await openPage();
    await typeInBox("1\n2\n3\n4\n5\nș");
    clickButton("Add");
    await until(() => !!mark(), "the text on the page");
    const height = Number(mark()!.getAttribute("height")) / scale();
    expect(height).toBeCloseTo(86.5, 0);
    const box = await savedBox(fake);
    const [, bottom, , top] = (box as { rect: number[] }).rect;
    expect(top).toBeCloseTo(792 - 40, 0);
    expect(top - bottom).toBeCloseTo(height, 1);
  });

  it("names a letter it can't write, and keeps the entry open", async () => {
    const fake = await openPage();
    await typeInBox("Ana 😀");
    clickButton("Add");
    await until(() => fake.notifications.length > 0, "the notification");
    expect(fake.notifications).toEqual([
      expect.objectContaining({ level: "error", title: "Text not added", body: expect.stringContaining("“😀”") }),
    ]);
    expect(entryBox()?.value).toBe("Ana 😀");
    expect(entryBox()?.readOnly).toBe(false);
    expect(mark()).toBeNull();
    expect(fake.titles.at(-1)).toBe("report.pdf");
    retype("Ana");
    clickButton("Add");
    await until(() => !!mark(), "the text on the page");
    expect(mark()!.textContent).toBe("Ana");
  });

  it("puts a letter a form can't hold in the panel's error line, and the rest still saves", async () => {
    const fake = await openPage();
    const [name] = await openForms(2);
    type(name, "Ștefan");
    type(name, "Ștefan 東");
    expect(document.querySelector('[role="tabpanel"]')?.textContent).toContain("“東”");
    expect(name.value).toBe("Ștefan");
    press("s");
    await until(() => fake.titles.at(-1) === "report.pdf", "the save");
    const saved = await PDFDocument.load(fake.files.get(`home:${PATH}`)!);
    expect(saved.getForm().getTextField("applicant").getText()).toBe("Ștefan");
  });
});
