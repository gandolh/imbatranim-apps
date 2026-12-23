// @vitest-environment jsdom
import { act } from "react";
import type { SystemHandle } from "@imbatranim/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanupRendered,
  clickButton,
  createFakeSystem,
  fakeHost,
  renderWithSystem,
  settle,
} from "@imbatranim-office/shared/testing";
import { App } from "./App";
import { LostFormulaError } from "./engine/sharedFormulas";

const engine = vi.hoisted(() => ({
  created: [] as {
    container: HTMLElement;
    loaded: unknown[];
    destroyed: boolean;
    edit: () => void;
  }[],
  lossy: [] as string[],
  retained: 0,
  released: 0,
  snapshot: () => Promise.resolve(null as unknown),
  firstCalculationPending: false,
}));

vi.mock("./engine/univer", () => ({
  createSheetEngine: (container: HTMLElement) => {
    const instance = {
      container,
      loaded: [] as unknown[],
      destroyed: false,
      edit: () => {},
    };
    engine.created.push(instance);
    return Promise.resolve({
      loadWorkbook: (data: unknown) => instance.loaded.push(data),
      snapshot: () => engine.snapshot(),
      firstCalculationPending: () => engine.firstCalculationPending,
      onEdit: (cb: () => void) => {
        instance.edit = cb;
      },
      editCount: () => 0,
      destroy: () => {
        instance.destroyed = true;
      },
    });
  },
}));

vi.mock("./engine/xlsxBridge", () => ({
  retainXlsxWorker: () => {
    engine.retained++;
    return () => {
      engine.released++;
    };
  },
  xlsxToUniver: () => Promise.resolve({ workbook: { id: "wb", name: "book" }, lossy: engine.lossy }),
  univerToXlsx: () => Promise.resolve(new ArrayBuffer(0)),
}));

beforeEach(() => {
  engine.created = [];
  engine.lossy = [];
  engine.retained = 0;
  engine.released = 0;
  engine.snapshot = () => Promise.resolve(null);
  engine.firstCalculationPending = false;
});

afterEach(() => {
  cleanupRendered();
  vi.restoreAllMocks();
});

async function openSheet() {
  for (let i = 0; i < 4; i++) await settle();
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

describe("Sheets, as a kit app", () => {
  it("opens the .xlsx the window was opened with, in a grid mounted inside the window", async () => {
    const fake = createFakeSystem({
      appId: "office-sheets",
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-sheets" })} />, fake.system);
    await openSheet();

    expect(fake.fsCalls).toEqual(["readWithVersion home:Documents/book.xlsx"]);
    expect(engine.created).toHaveLength(1);
    expect(view.container.contains(engine.created[0].container)).toBe(true);
    expect(engine.created[0].loaded).toEqual([{ id: "wb", name: "book" }]);
    expect(engine.retained).toBe(1);
    expect(fake.notifications).toEqual([]);
  });

  it("refuses an .xls by name, before reading it, and offers to open another file", async () => {
    const fake = createFakeSystem({
      files: { "home:Documents/old.xls": new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]) },
      intent: { root: "home", openPath: "Documents/old.xls" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();

    expect(fake.fsCalls).toEqual([]);
    expect(engine.created).toHaveLength(0);
    expect(view.container.textContent).toContain(
      "Excel 97-2003 (.xls) is not supported. Sheets reads .xlsx and .csv files.",
    );
    expect(view.container.textContent).toContain("Open a spreadsheet instead");
    expect(view.container.textContent).not.toContain("Save");
    expect(fake.notifications).toHaveLength(1);
  });

  it("refuses an .xlsx whose first bytes are not a zip, without a grid", async () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    const fake = createFakeSystem({
      files: { "home:Documents/renamed.xlsx": ole },
      intent: { root: "home", openPath: "Documents/renamed.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();

    expect(fake.fsCalls).toEqual(["readWithVersion home:Documents/renamed.xlsx"]);
    expect(engine.created).toHaveLength(0);
    expect(view.container.textContent).toContain("Excel 97-2003 file named .xlsx");
    expect(fake.notifications).toHaveLength(1);
  });

  it("reads a refused file again when it is picked again, once it is a workbook", async () => {
    const fake = createFakeSystem({
      files: { "home:Documents/renamed.xlsx": new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) },
      intent: { root: "home", openPath: "Documents/renamed.xlsx" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();
    await fake.system.fs.upload("home", "Documents/renamed.xlsx", new TextEncoder().encode("PK fake"), "renamed.xlsx");

    fake.answerOpen(() => ({ root: "home", path: "Documents/renamed.xlsx" }));
    clickButton("Open a spreadsheet instead");
    await openSheet();
    expect(engine.created).toHaveLength(1);
    expect(engine.created[0].loaded).toEqual([{ id: "wb", name: "book" }]);
  });

  it("asks before saving over a workbook another window has saved, and Cancel keeps both", async () => {
    engine.snapshot = () => Promise.resolve({ id: "wb", sheetOrder: [] });
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();
    act(() => engine.created[0].edit());
    await fake.system.fs.upload("home", "Documents/book.xlsx", new TextEncoder().encode("theirs"), "book.xlsx");

    clickButton("Save");
    await openSheet();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("changed on disk since you opened it");
    clickButton("Cancel");
    await openSheet();
    expect(new TextDecoder().decode(fake.files.get("home:Documents/book.xlsx"))).toBe("theirs");
    expect(fake.titles.at(-1)).toBe("book.xlsx •");
  });

  it("writes nothing when a formula can't be read, and says which cell it is", async () => {
    engine.snapshot = () => Promise.reject(new LostFormulaError("Budget", 2, 3));
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();
    act(() => engine.created[0].edit());
    clickButton("Save");
    await openSheet();

    const words =
      'The formula in D3 of "Budget" could not be read, so the spreadsheet was not saved. Type it again and save.';
    expect(view.container.textContent).toContain(words);
    expect(fake.notifications).toMatchObject([{ level: "error", title: "Not saved", body: words }]);
    expect(new TextDecoder().decode(fake.files.get("home:Documents/book.xlsx"))).toBe("PK fake");
    expect(fake.titles.at(-1)).toBe("book.xlsx •");
  });

  it("opens a .csv through the CSV parser, not the worker", async () => {
    const fake = createFakeSystem({
      files: { "home:Documents/data.csv": 'a,b\r\n007,"x,y"\r\n' },
      intent: { root: "home", openPath: "Documents/data.csv" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();

    const [loaded] = engine.created[0].loaded as { sheets: Record<string, { cellData: object }> }[];
    expect(JSON.stringify(loaded)).toContain("007");
    expect(JSON.stringify(loaded)).toContain("x,y");
  });

  it("warns, in the window and the notification centre, when a save would lose something", async () => {
    engine.lossy = ["charts"];
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();

    expect(fake.notifications).toHaveLength(1);
    expect(fake.notifications[0]).toMatchObject({
      level: "warning",
      title: "Some of this workbook cannot be saved",
    });
    expect(view.container.textContent).toContain("chart");
  });

  it("marks an edit dirty", async () => {
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();
    act(() => engine.created[0].edit());
    expect(fake.titles.at(-1)).toBe("book.xlsx •");
  });

  it("offers its own Open button when the window was opened without a file", async () => {
    const fake = createFakeSystem();
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await settle();
    expect(view.container.textContent).toContain("Nothing open");
    expect(engine.created).toHaveLength(0);
  });

  it("tears the grid down and releases the worker when the window closes", async () => {
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost()} />, fake.system);
    await openSheet();
    expect(engine.released).toBe(0);
    view.unmount();
    expect(engine.created[0].destroyed).toBe(true);
    expect(engine.released).toBe(1);
  });

  it("uses only the capabilities its descriptor entry asks for", async () => {
    engine.lossy = ["charts"];
    const fake = createFakeSystem({
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const recorded = recordingHandle(fake.system);
    renderWithSystem(<App windowId="window-1" host={fakeHost()} />, recorded.system);
    await openSheet();
    act(() => engine.created[0].edit());
    await settle();

    const always = ["protocolVersion", "appId", "windowId", "window", "appearance", "on"];
    const capabilities = [...recorded.used].filter((p) => !always.includes(p)).sort();
    expect(capabilities).toEqual(["fs", "intents", "notify"]);
  });
});

describe("Sheets saving during the first calculation", () => {
  it("says the save waits for the formulas, and writes once they are done", async () => {
    const fake = createFakeSystem({
      appId: "office-sheets",
      files: { "home:Documents/book.xlsx": "PK fake" },
      intent: { root: "home", openPath: "Documents/book.xlsx" },
    });
    const view = renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-sheets" })} />, fake.system);
    await openSheet();
    let calculated = (_: unknown) => {};
    engine.snapshot = () => new Promise((resolve) => (calculated = resolve));
    engine.firstCalculationPending = true;
    act(() => engine.created[0].edit());
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
    });
    await settle();
    expect(view.container.querySelector('[role="status"]')?.textContent).toBe(
      "Saving once the formulas finish calculating…",
    );
    expect(fake.fsCalls).not.toContain("upload home:Documents/book.xlsx");

    engine.firstCalculationPending = false;
    await act(async () => calculated({ id: "wb", sheetOrder: [] }));
    for (let i = 0; i < 4; i++) await settle();
    expect(view.container.querySelector('[role="status"]')).toBeNull();
    expect(fake.fsCalls).toContain("upload home:Documents/book.xlsx");
  });
});
