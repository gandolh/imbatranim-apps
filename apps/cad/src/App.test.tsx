// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanupRendered,
  clickButton,
  createFakeSystem,
  fakeHost,
  renderWithSystem,
  settle,
  type FakeSystem,
} from "@imbatranim-office/shared/testing";
import { App } from "./App";
import { readDxf } from "./engine/dxf/read";

const APARTMENT = readFileSync(join(import.meta.dirname, "../fixtures/apartment.dxf"));

const SMALL_DXF = [
  "0",
  "SECTION",
  "2",
  "TABLES",
  "0",
  "TABLE",
  "2",
  "LAYER",
  "70",
  "1",
  "0",
  "LAYER",
  "2",
  "WALLS",
  "70",
  "0",
  "62",
  "1",
  "6",
  "CONTINUOUS",
  "0",
  "ENDTAB",
  "0",
  "ENDSEC",
  "0",
  "SECTION",
  "2",
  "ENTITIES",
  "0",
  "LINE",
  "8",
  "WALLS",
  "10",
  "0",
  "20",
  "0",
  "30",
  "0",
  "11",
  "10",
  "21",
  "0",
  "31",
  "0",
  "0",
  "LINE",
  "8",
  "WALLS",
  "10",
  "10",
  "20",
  "0",
  "30",
  "0",
  "11",
  "10",
  "21",
  "8",
  "31",
  "0",
  "0",
  "ENDSEC",
  "0",
  "EOF",
  "",
].join("\n");

const ONE_CIRCLE = [
  "0",
  "SECTION",
  "2",
  "ENTITIES",
  "0",
  "CIRCLE",
  "8",
  "0",
  "10",
  "0",
  "20",
  "0",
  "30",
  "0",
  "40",
  "2",
  "0",
  "ENDSEC",
  "0",
  "EOF",
  "",
].join("\n");

function clickButtonByLabel(label: string) {
  const b = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (!b) throw new Error(`no "${label}" button`);
  act(() => b.click());
}

function commandInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[aria-label="Command line"]');
  if (!input) throw new Error("no command line");
  return input;
}

function typeLine(text: string) {
  const input = commandInput();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
}

async function until(done: () => boolean) {
  for (let i = 0; i < 200 && !done(); i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
  }
}

function promptText(): string {
  return document.querySelector('[data-testid="cad-command-line"]')?.textContent ?? "";
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  cleanupRendered();
  vi.restoreAllMocks();
});

describe("CAD App", () => {
  it("opens the .dxf it was launched with and shows its name", async () => {
    const fake = createFakeSystem({
      appId: "office-cad",
      files: { "home:Drawings/plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "Drawings/plan.dxf" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-cad" })} />, fake.system);
    await settle();
    expect(fake.fsCalls).toEqual(["readWithVersion home:Drawings/plan.dxf"]);
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dxf");
    expect(fake.titles.at(-1)).toBe("plan.dxf");
    expect(fake.recents).toContain("home:Drawings/plan.dxf");
    expect(promptText()).toContain("Command:");
  });

  it("opens apartment.dxf and says which objects it keeps as drawn", async () => {
    const fake = createFakeSystem({
      files: { "home:apartment.dxf": APARTMENT },
      intent: { root: "home", openPath: "apartment.dxf" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    const text = promptText();
    expect(text).toContain("Shown as drawn, not editable here yet");
    for (const part of ["7 dimensions", "5 hatches", "1 leader", "1 table"]) expect(text).toContain(part);
  });

  it("draws with typed coordinates, marks the window dirty and saves over the file it read", async () => {
    const fake = createFakeSystem({
      files: { "home:Drawings/plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "Drawings/plan.dxf" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    typeLine("L");
    expect(promptText()).toContain("Specify first point:");
    typeLine("0,0");
    typeLine("@4,0");
    typeLine("@3<90");
    typeLine("");
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dxf •");
    expect(fake.titles.at(-1)).toBe("plan.dxf •");
    expect(fake.closeGuard()).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    expect(fake.fsCalls).toContain("upload home:Drawings/plan.dxf");
    const saved = readDxf(fake.files.get("home:Drawings/plan.dxf")!).doc;
    const lines = saved.all().filter((e) => e.kind === "line");
    expect(lines).toHaveLength(4);
    expect(lines[3].kind === "line" && lines[3].b).toEqual({ x: 4, y: 3 });
    expect(saved.layers.get("WALLS")?.color).toBe(1);
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dxf");
  });

  it("asks before overwriting a file that changed on disk", async () => {
    const fake = createFakeSystem({
      files: { "home:plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "plan.dxf" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    typeLine("C");
    typeLine("5,5");
    typeLine("2");
    await fake.system.fs.upload("home", "plan.dxf", new TextEncoder().encode(SMALL_DXF), "plan.dxf");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    expect(document.body.textContent).toMatch(/changed/i);
    clickButton("Overwrite");
    await settle();
    const saved = readDxf(fake.files.get("home:plan.dxf")!).doc;
    expect(saved.all().some((e) => e.kind === "circle")).toBe(true);
  });

  it("after Save as, Reload from disk reads the file saved to, not the one launched with", async () => {
    const fake = createFakeSystem({
      files: { "home:a.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "a.dxf" },
    });
    fake.system.fs.pickSave = async () => ({ root: "home", path: "b.dxf" });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    clickButtonByLabel("Save as…");
    await until(() => fake.files.has("home:b.dxf"));
    await fake.system.fs.upload("home", "b.dxf", new TextEncoder().encode(ONE_CIRCLE), "b.dxf");
    typeLine("L");
    typeLine("0,0");
    typeLine("1,1");
    typeLine("");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    clickButton("Reload from disk");
    await until(() => (document.querySelector('[data-testid="cad-file-name"]')?.textContent ?? "") === "b.dxf");
    await settle();
    expect(fake.fsCalls.filter((c) => c.startsWith("readWithVersion")).at(-1)).toBe("readWithVersion home:b.dxf");
  });

  it("opens Save as in the drawing’s folder", async () => {
    const fake = createFakeSystem({
      files: { "home:Drawings/2026/plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "Drawings/2026/plan.dxf" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    clickButtonByLabel("Save as…");
    await settle();
    expect(fake.dialogs.at(-1)).toEqual({
      kind: "save",
      options: {
        title: "Save drawing as",
        extensions: ["dxf"],
        suggestedName: "plan.dxf",
        startIn: { root: "home", path: "Drawings/2026" },
      },
    });
  });

  it("opens Save as for a new drawing without a start folder", async () => {
    const fake = createFakeSystem();
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    clickButtonByLabel("Save as…");
    await settle();
    expect(fake.dialogs.at(-1)?.kind).toBe("save");
    expect(fake.dialogs.at(-1)?.options.startIn).toBeUndefined();
  });

  it("starts an untitled drawing without a file, and Save asks where (Save as)", async () => {
    const fake = createFakeSystem();
    fake.system.fs.pickSave = async () => ({ root: "home", path: "Drawings/room" });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("Drawing1.dxf");
    typeLine("REC");
    typeLine("0,0");
    typeLine("@10,8");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    await settle();
    expect(fake.files.has("home:Drawings/room.dxf")).toBe(true);
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("room.dxf");
    const saved = readDxf(fake.files.get("home:Drawings/room.dxf")!).doc;
    expect(saved.all().map((e) => e.kind)).toEqual(["polyline"]);
  });

  it("exports SVG and PDF through the save dialog", async () => {
    const fake = createFakeSystem({
      files: { "home:plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "plan.dxf" },
    });
    let ask = "out/plan.svg";
    fake.system.fs.pickSave = async () => ({ root: "home", path: ask });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    act(() => {
      document.querySelector<HTMLButtonElement>('button[aria-label="Export as SVG…"]')!.click();
    });
    await until(() => fake.files.has("home:out/plan.svg"));
    const svg = new TextDecoder().decode(fake.files.get("home:out/plan.svg"));
    expect(svg).toContain("<svg");
    expect(svg).toContain('data-layer="WALLS"');
    ask = "out/plan.pdf";
    act(() => {
      document.querySelector<HTMLButtonElement>('button[aria-label="Export as PDF…"]')!.click();
    });
    await until(() => fake.files.has("home:out/plan.pdf"));
    const pdf = fake.files.get("home:out/plan.pdf");
    expect(pdf && new TextDecoder().decode(pdf.subarray(0, 5))).toBe("%PDF-");
    expect(fake.notifications.filter((n) => n.title === "Exported")).toHaveLength(2);
  });

  it("opens the Layers dialog from LA and creates a layer", async () => {
    const fake = createFakeSystem();
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    typeLine("LA");
    await settle();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Layers");
    clickButton("New layer");
    await settle();
    const dialogs = document.querySelectorAll('[role="dialog"]');
    const nameInput = dialogs[dialogs.length - 1].querySelector<HTMLInputElement>(
      'input:not([type="radio"]):not([type="checkbox"])',
    )!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(nameInput, "WALLS");
      nameInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    clickButton("Create");
    await settle();
    const rows = [...document.querySelectorAll('[role="dialog"] [role="listitem"]')].map((r) => r.textContent);
    expect(rows.some((t) => t?.includes("WALLS"))).toBe(true);
  });

  it("puts the status toggles, the snaps and the units in More, a phone's only status button", async () => {
    const fake = createFakeSystem();
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    const ortho = () => [...document.querySelectorAll("button")].find((b) => b.textContent === "ORTHO");
    expect(ortho()?.getAttribute("aria-pressed")).toBe("false");
    const more = document.querySelector<HTMLButtonElement>('button[aria-label="More"]');
    act(() => {
      more?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    const menu = document.querySelector('[role="menu"][aria-label="More"]');
    const items = [...(menu?.querySelectorAll('[role="menuitemcheckbox"]') ?? [])].map((i) => i.textContent);
    expect(items.slice(0, 3)).toEqual(["Ortho", "Polar tracking", "Object snaps"]);
    expect(items).not.toContain("Endpoint");
    const row = (name: string) =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((i) => i.textContent?.startsWith(name));
    act(() => {
      row("Object snap settings")?.click();
    });
    await settle();
    const snaps = document.querySelector('[role="menu"][aria-label="Object snaps"]');
    expect(snaps?.textContent).toContain("Endpoint");
    expect(document.querySelector('[role="menu"][aria-label="More"]')).toBeNull();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await settle();
    act(() => {
      more?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    act(() => {
      row("Units:")?.click();
    });
    await settle();
    const units = document.querySelector('[role="menu"][aria-label="Units"]');
    expect(units?.textContent).toContain("Feet and inches");
    expect(document.querySelector('[role="menu"][aria-label="More"]')).toBeNull();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await settle();
    act(() => {
      more?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].find(
      (i) => i.textContent === "Ortho",
    );
    act(() => {
      item?.click();
    });
    await settle();
    expect(ortho()?.getAttribute("aria-pressed")).toBe("true");
  });
});

type Reply = { binary?: Uint8Array; text?: string; code: number };
function stubServer(reply: (dwg: Uint8Array) => Reply) {
  const opened: string[] = [];
  class FakeWebSocket {
    binaryType = "blob";
    onopen: (() => void) | null = null;
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onclose: ((e: { code: number }) => void) | null = null;
    constructor(url: string) {
      opened.push(url);
      setTimeout(() => this.onopen?.(), 0);
    }
    send(data: ArrayBuffer) {
      const r = reply(new Uint8Array(data));
      setTimeout(() => {
        if (r.binary) {
          const copy = new Uint8Array(r.binary);
          this.onmessage?.({ data: copy.buffer });
        }
        if (r.text) this.onmessage?.({ data: r.text });
        this.onclose?.({ code: r.code });
      }, 0);
    }
    close() {}
  }
  vi.stubGlobal("WebSocket", FakeWebSocket);
  return opened;
}

const SERVER = {
  http: "http://localhost/api/marketplace/apps/imbatranim-office/server",
  ws: "ws://localhost/api/marketplace/apps/imbatranim-office/server",
};
const DWG = "AC1032 a drawing the server converts";

function askableServer(answer: () => Promise<typeof SERVER> = async () => SERVER) {
  return { request: vi.fn(answer) };
}

describe("which drawing is open, and which one a save writes", () => {
  const A = "home:a.dxf";
  const B = "home:b.dxf";
  const kindsIn = (fake: FakeSystem, key: string) =>
    readDxf(fake.files.get(key)!)
      .doc.all()
      .map((e) => e.kind);
  const shownName = () => document.querySelector('[data-testid="cad-file-name"]')?.textContent;
  const question = () => document.querySelector('[role="dialog"], [role="alertdialog"]')?.textContent ?? null;

  async function openA(files: Record<string, string> = {}) {
    const fake = createFakeSystem({
      files: { [A]: SMALL_DXF, ...files },
      intent: { root: "home", openPath: "a.dxf" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    return fake;
  }

  function drawCircle() {
    typeLine("C");
    typeLine("5,5");
    typeLine("2");
  }

  async function press(label: string) {
    clickButtonByLabel(label);
    await settle();
    await settle();
  }

  async function pick(fake: FakeSystem, path: string) {
    fake.answerOpen(() => ({ root: "home", path }));
    await press("Open… (DXF, DWG)");
  }

  async function saveAs(fake: FakeSystem, path: string) {
    fake.answerSave(() => ({ root: "home", path }));
    await press("Save as…");
  }

  async function ctrlS() {
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
  }

  async function answer(label: string) {
    clickButton(label);
    await settle();
    await settle();
  }

  function holdUploads(fake: FakeSystem) {
    const upload = fake.system.fs.upload;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    fake.system.fs.upload = async (...args) => {
      await held;
      return upload(...args);
    };
    return async () => {
      release();
      await settle();
      await settle();
    };
  }

  it("opens the first file again after Save as, from the disk, and saves it without asking", async () => {
    const fake = await openA();
    drawCircle();
    await saveAs(fake, "b.dxf");
    expect(shownName()).toBe("b.dxf");

    await pick(fake, "a.dxf");
    expect(shownName()).toBe("a.dxf");

    typeLine("L");
    typeLine("0,0");
    typeLine("1,1");
    typeLine("");
    await ctrlS();
    expect(question()).toBeNull();
    expect(shownName()).toBe("a.dxf");
    expect(kindsIn(fake, A)).toEqual(["line", "line", "line"]);
    expect(kindsIn(fake, B)).toEqual(["line", "line", "circle"]);
  });

  it("opens the first file again after New, without the edits that were discarded", async () => {
    const fake = await openA();
    drawCircle();
    await press("New drawing");
    await answer("Discard");
    expect(shownName()).toBe("Drawing1.dxf");

    await pick(fake, "a.dxf");
    expect(shownName()).toBe("a.dxf");
    await ctrlS();
    expect(question()).toBeNull();
    expect(kindsIn(fake, A)).toEqual(["line", "line"]);
  });

  it("asks about unsaved changes before it opens a second file or the same one again", async () => {
    const fake = await openA({ "home:c.dxf": ONE_CIRCLE });
    drawCircle();
    for (const path of ["c.dxf", "a.dxf"]) {
      await pick(fake, path);
      expect(question(), path).toContain("a.dxf has unsaved changes");
      await answer("Cancel");
      expect(shownName(), path).toBe("a.dxf •");
    }
    expect(fake.dialogs).toEqual([]);

    await pick(fake, "a.dxf");
    await answer("Discard");
    expect(shownName()).toBe("a.dxf");
    await ctrlS();
    expect(kindsIn(fake, A)).toEqual(["line", "line"]);
  });

  it.each([
    ["the first file again", "a.dxf", ["line", "line", "circle"]],
    ["a second file", "c.dxf", ["circle", "circle"]],
  ])("keeps the name of %s, opened before Save as has finished", async (_, path, kinds) => {
    const fake = await openA({ "home:c.dxf": ONE_CIRCLE });
    const finishUpload = holdUploads(fake);
    await saveAs(fake, "b.dxf");
    await pick(fake, path);
    await finishUpload();
    expect(shownName()).toBe(path);

    drawCircle();
    await ctrlS();
    expect(question()).toBeNull();
    expect(kindsIn(fake, `home:${path}`)).toEqual(kinds);
    expect(kindsIn(fake, B)).toEqual(["line", "line"]);
  });

  it("leaves a new drawing untitled when Save as of the one before finishes", async () => {
    const fake = await openA();
    const finishUpload = holdUploads(fake);
    await saveAs(fake, "b.dxf");
    await press("New drawing");
    await finishUpload();
    expect(shownName()).toBe("Drawing1.dxf");
    drawCircle();
    fake.answerSave(() => null);
    await ctrlS();
    expect(fake.dialogs.at(-1)?.kind).toBe("save");
    expect(kindsIn(fake, B)).toEqual(["line", "line"]);
  });

  it("keeps a new drawing when the save of the one before asks, and the answer is Reload", async () => {
    const fake = await openA();
    await fake.system.fs.upload("home", "a.dxf", new TextEncoder().encode(ONE_CIRCLE), "a.dxf");
    drawCircle();
    const finishUpload = holdUploads(fake);
    await ctrlS();
    await press("New drawing");
    await answer("Discard");
    await finishUpload();
    expect(question()).toContain("a.dxf changed on disk");
    await answer("Reload from disk");
    expect(shownName()).toBe("Drawing1.dxf");
  });

  it("keeps a new drawing when the one that was still opening arrives", async () => {
    const fake = createFakeSystem({ files: { [A]: SMALL_DXF }, intent: { root: "home", openPath: "a.dxf" } });
    const read = fake.system.fs.readWithVersion.bind(fake.system.fs);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    fake.system.fs.readWithVersion = async (root, path) => {
      await held;
      return read(root, path);
    };
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    await press("New drawing");
    release();
    await settle();
    await settle();
    expect(shownName()).toBe("Drawing1.dxf");
    expect(document.body.textContent).not.toContain("Opening drawing");
  });

  it("opens a file whose edits are still being saved only once they are written", async () => {
    const fake = await openA();
    drawCircle();
    const finishUpload = holdUploads(fake);
    await ctrlS();
    await pick(fake, "a.dxf");
    await answer("Discard");
    await finishUpload();
    expect(shownName()).toBe("a.dxf");
    drawCircle();
    await ctrlS();
    expect(question()).toBeNull();
    expect(kindsIn(fake, A)).toEqual(["line", "line", "circle", "circle"]);
  });
});

describe("CAD App with DWG", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens a DWG through the server, titled with the DWG’s name", async () => {
    const sent: string[] = [];
    const opened = stubServer((dwg) => {
      sent.push(new TextDecoder().decode(dwg));
      return { binary: gzipSync(SMALL_DXF), code: 1000 };
    });
    const fake = createFakeSystem({
      server: askableServer(),
      files: { "home:Drawings/plan.dwg": DWG },
      intent: { root: "home", openPath: "Drawings/plan.dwg" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => promptText().includes("Converted from DWG"));
    expect(opened).toEqual([`${SERVER.ws}/dwg-to-dxf`]);
    expect(sent).toEqual([DWG]);
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dwg");
    expect(promptText()).toContain("AutoCAD 2018");
    expect(fake.recents).toContain("home:Drawings/plan.dwg");
    expect(fake.titles.at(-1)).toBe("plan.dwg");
  });

  it("saves a DWG drawing through the dialog, in the DWG’s folder with its .dxf suggested", async () => {
    stubServer(() => ({ binary: gzipSync(SMALL_DXF), code: 1000 }));
    const fake = createFakeSystem({
      server: askableServer(),
      files: { "home:Drawings/plan.dwg": DWG },
      intent: { root: "home", openPath: "Drawings/plan.dwg" },
    });
    fake.answerSave((options) => ({ root: "home", path: `Drawings/${options.suggestedName}` }));
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => promptText().includes("Converted from DWG"));
    typeLine("C");
    typeLine("5,5");
    typeLine("2");
    expect(fake.titles.at(-1)).toBe("plan.dwg •");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await until(() => fake.files.has("home:Drawings/plan.dxf"));
    await settle();
    expect(fake.dialogs.filter((d) => d.kind === "save").map((d) => d.options)).toEqual([
      {
        title: "Save drawing as DXF",
        extensions: ["dxf"],
        suggestedName: "plan.dxf",
        startIn: { root: "home", path: "Drawings" },
      },
    ]);
    expect(new TextDecoder().decode(fake.files.get("home:Drawings/plan.dwg"))).toBe(DWG);
    const saved = readDxf(fake.files.get("home:Drawings/plan.dxf")!).doc;
    expect(saved.all().some((e) => e.kind === "circle")).toBe(true);
    expect(view.container.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dxf");
    expect(fake.titles.at(-1)).toBe("plan.dxf");
  });

  it("leaves the DWG drawing unsaved when its save dialog is cancelled", async () => {
    stubServer(() => ({ binary: gzipSync(SMALL_DXF), code: 1000 }));
    const fake = createFakeSystem({
      server: askableServer(),
      files: { "home:plan.dwg": DWG, "home:plan.dxf": "an older export" },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => promptText().includes("Converted from DWG"));
    typeLine("C");
    typeLine("5,5");
    typeLine("2");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    expect(fake.dialogs.at(-1)).toMatchObject({
      kind: "save",
      options: { suggestedName: "plan.dxf", startIn: { root: "home", path: "" } },
    });
    expect(new TextDecoder().decode(fake.files.get("home:plan.dxf"))).toBe("an older export");
    expect(fake.titles.at(-1)).toBe("plan.dwg •");
  });

  it("says so on a desktop that cannot start the server", async () => {
    const fake = createFakeSystem({
      files: { "home:plan.dwg": DWG },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      "This desktop can’t start the Office server, so plan.dwg could not be converted. DXF drawings still open.",
    );
    expect(fake.notifications.at(-1)?.level).toBe("error");
  });

  it("asks for no server to open a DXF", async () => {
    const server = askableServer();
    const fake = createFakeSystem({
      server,
      files: { "home:plan.dxf": SMALL_DXF },
      intent: { root: "home", openPath: "plan.dxf" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    await settle();
    expect(document.querySelector('[data-testid="cad-file-name"]')?.textContent).toBe("plan.dxf");
    expect(server.request).not.toHaveBeenCalled();
  });

  it("asks for the server on the first DWG, says so while it starts, and keeps it for the next", async () => {
    const opened = stubServer(() => ({ binary: gzipSync(SMALL_DXF), code: 1000 }));
    let start!: () => void;
    const server = askableServer(() => new Promise<typeof SERVER>((resolve) => (start = () => resolve(SERVER))));
    const fake = createFakeSystem({
      server,
      files: { "home:plan.dwg": DWG, "home:Drawings/room.dwg": DWG },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => view.container.textContent.includes("Starting the DWG converter…"));
    expect(opened).toEqual([]);
    act(() => start());
    await until(() => promptText().includes("Converted from DWG"));
    expect(server.request).toHaveBeenCalledTimes(1);
    act(() => fake.deliverIntent({ root: "home", openPath: "Drawings/room.dwg" }));
    await until(() => view.container.querySelector('[data-testid="cad-file-name"]')?.textContent === "room.dwg");
    expect(opened).toEqual([`${SERVER.ws}/dwg-to-dxf`, `${SERVER.ws}/dwg-to-dxf`]);
    expect(server.request).toHaveBeenCalledTimes(1);
  });

  it("says why when the server does not start, stays usable, and asks again for the next DWG", async () => {
    stubServer(() => ({ binary: gzipSync(SMALL_DXF), code: 1000 }));
    const server = askableServer(() =>
      Promise.reject(
        new Error("Office's server didn't start: 4 app servers are running already; close one of those apps first"),
      ),
    );
    const fake = createFakeSystem({
      server,
      files: { "home:plan.dwg": DWG, "home:room.dwg": DWG },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => !!document.querySelector('[role="alert"]'));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      "The DWG converter didn’t start, so plan.dwg could not be opened. Office's server didn't start: 4 app servers are running already; close one of those apps first. DXF drawings still open.",
    );
    typeLine("C");
    typeLine("5,5");
    typeLine("2");
    expect(fake.titles.at(-1)).toBe("Drawing1.dxf •");
    server.request.mockImplementation(async () => SERVER);
    act(() => fake.deliverIntent({ root: "home", openPath: "room.dwg" }));
    await until(() => view.container.querySelector('[data-testid="cad-file-name"]')?.textContent === "room.dwg");
    expect(server.request).toHaveBeenCalledTimes(2);
  });

  it("opens the same DWG when it is picked again after its converter did not start", async () => {
    stubServer(() => ({ binary: gzipSync(SMALL_DXF), code: 1000 }));
    const server = askableServer(() => Promise.reject(new Error("no room")));
    const fake = createFakeSystem({
      server,
      files: { "home:plan.dwg": DWG },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => !!document.querySelector('[role="alert"]'));
    server.request.mockImplementation(async () => SERVER);
    fake.answerOpen(() => ({ root: "home", path: "plan.dwg" }));
    clickButtonByLabel("Open… (DXF, DWG)");
    await until(() => fake.titles.at(-1) === "plan.dwg");
    expect(fake.titles.at(-1)).toBe("plan.dwg");
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it("offers .dwg in the Open dialog when the desktop can start the server", async () => {
    const withServer = createFakeSystem({ server: askableServer() });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, withServer.system);
    await settle();
    clickButtonByLabel("Open… (DXF, DWG)");
    await settle();
    expect(withServer.dialogs.at(-1)?.options.extensions).toEqual(["dxf", "dwg"]);
    cleanupRendered();

    const without = createFakeSystem();
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, without.system);
    await settle();
    clickButtonByLabel("Open… (DXF, DWG)");
    await settle();
    expect(without.dialogs.at(-1)?.options.extensions).toEqual(["dxf"]);
  });

  it("says so when the server does not answer", async () => {
    stubServer(() => ({ code: 1006 }));
    const fake = createFakeSystem({
      server: askableServer(),
      files: { "home:plan.dwg": DWG },
      intent: { root: "home", openPath: "plan.dwg" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await until(() => !!document.querySelector('[role="alert"]'));
    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/^The Office server is not answering/);
  });

  it("names the version LibreDWG could not read, and the other failures in a sentence", async () => {
    const cases: [Reply, RegExp][] = [
      [
        { text: '{"error":"unreadable","version":"AC1032"}', code: 1000 },
        /could not read plan\.dwg \(AutoCAD 2018 format\)/,
      ],
      [{ text: '{"error":"timeout","version":"AC1015"}', code: 1000 }, /took longer than 60 s/],
      [{ text: '{"error":"not-dwg"}', code: 1000 }, /plan\.dwg is not a DWG drawing/],
      [{ code: 1009 }, /CAD converts DWG drawings up to 50 MB/],
    ];
    for (const [reply, sentence] of cases) {
      stubServer(() => reply);
      const fake = createFakeSystem({
        server: askableServer(),
        files: { "home:plan.dwg": DWG },
        intent: { root: "home", openPath: "plan.dwg" },
      });
      renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
      await until(() => !!document.querySelector('[role="alert"]'));
      expect(document.querySelector('[role="alert"]')?.textContent).toMatch(sentence);
      cleanupRendered();
    }
  });
});
