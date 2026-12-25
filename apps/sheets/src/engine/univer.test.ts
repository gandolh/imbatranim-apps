// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { SET_ARRAYS } from "./arrays";
import { LostFormulaError } from "./sharedFormulas";
import { CALCULATION_WAIT_MS, type PROGRESS_STRINGS, createSheetEngine } from "./univer";

type FitRows = { subUnitId: string; ranges: { startRow: number; endRow: number }[] };

const u = vi.hoisted(() => ({
  presetConfig: null as null | Record<string, unknown>,
  commandListener: null as null | ((c: { type: number; id: string; params?: object }) => void),
  waits: [] as (number | undefined)[],
  calculation: Promise.resolve<void>(undefined),
  saved: 0,
  univerDisposed: false,
  order: [] as string[],
  values: undefined as string | undefined,
  sheets: undefined as IWorkbookData["sheets"] | undefined,
  fitted: [] as [string, number][],
  starts: [] as ((force: boolean) => void)[],
  ends: [] as ((state: number) => void)[],
  options: null as null | { locales: Record<string, unknown> },
  created: [] as Partial<IWorkbookData>[],
  asked: [] as { id: string; params: object }[],
}));

const STOPPED = 1;
const SUCCESS = 3;

vi.mock("@univerjs/presets", () => ({
  LocaleType: { EN_US: "enUS" },
  defaultTheme: {},
  merge: (...objects: object[]) => Object.assign({}, ...objects),
  createUniver: (options: { locales: Record<string, unknown> }) => {
    u.options = options;
    return {
      univer: {
        dispose: () => {
          u.univerDisposed = true;
          u.order.push("univer.dispose");
        },
      },
      univerAPI: {
        createWorkbook: (data: Partial<IWorkbookData>) => ({
          created: u.created.push(structuredClone(data)),
          // Univer tells of the arrays that went with a workbook a moment after the call.
          dispose: () => {
            void Promise.resolve().then(() => u.commandListener?.({ type: 2, id: SET_ARRAYS, params: {} }));
          },
          save: () => {
            u.saved++;
            u.order.push("save");
            if (u.sheets) return { id: "wb", sheetOrder: Object.keys(u.sheets), sheets: u.sheets };
            return u.values === undefined
              ? { id: "wb", sheetOrder: [] }
              : { id: "wb", sheetOrder: [], values: u.values };
          },
          getWorkbook: () => ({ getSnapshot: () => ({ ...data, ...(u.sheets && { sheets: u.sheets }) }) }),
        }),
        onCommandExecuted: (cb: (c: { type: number; id: string; params?: object }) => void) => {
          u.commandListener = cb;
          return { dispose: () => {} };
        },
        executeCommand: async (id: string, params: object) => {
          await Promise.resolve();
          u.commandListener?.({ type: 2, id, params });
          return true;
        },
        syncExecuteCommand: (id: string, params: object) => {
          if (id !== "sheet.operation.mark-dirty-row-auto-height") {
            u.asked.push({ id, params });
            u.commandListener?.({ type: 2, id, params });
            return true;
          }
          const { subUnitId, ranges } = params as FitRows;
          for (const { startRow, endRow } of ranges) {
            for (let row = startRow; row <= endRow; row++) u.fitted.push([subUnitId, row]);
          }
          u.commandListener?.({ type: 1, id });
          return true;
        },
        getFormula: () => ({
          moveFormulaRefOffset: (formula: string, columns: number, rows: number) =>
            `${formula} moved ${columns} right and ${rows} down`,
          onCalculationResultApplied: (timeout?: number) => {
            u.waits.push(timeout);
            u.order.push("wait");
            return u.calculation;
          },
          calculationStart: (cb: (force: boolean) => void) => {
            u.starts.push(cb);
            return { dispose: () => {} };
          },
          calculationEnd: (cb: (state: number) => void) => {
            u.ends.push(cb);
            return { dispose: () => {} };
          },
        }),
      },
    };
  },
}));

const start = () => u.starts.forEach((cb) => cb(false));
const end = (state: number) => u.ends.forEach((cb) => cb(state));

vi.mock("@univerjs/preset-sheets-core", () => ({
  UniverSheetsCorePreset: (config: Record<string, unknown>) => {
    u.presetConfig = config;
    return { plugins: [] };
  },
}));
vi.mock("@univerjs/preset-sheets-core/locales/en-US", () => ({ default: {} }));

class FakeWorker {
  static started: FakeWorker[] = [];
  terminated = false;
  readonly url: URL | string;
  readonly options?: WorkerOptions;
  constructor(url: URL | string, options?: WorkerOptions) {
    this.url = url;
    this.options = options;
    FakeWorker.started.push(this);
  }
  terminate() {
    this.terminated = true;
    u.order.push("worker.terminate");
  }
}

beforeEach(() => {
  FakeWorker.started = [];
  vi.stubGlobal("Worker", FakeWorker);
  Object.assign(u, {
    presetConfig: null,
    commandListener: null,
    waits: [],
    calculation: Promise.resolve(),
    saved: 0,
    univerDisposed: false,
    order: [],
    values: undefined,
    sheets: undefined,
    fitted: [],
    starts: [],
    ends: [],
    options: null,
    created: [],
    asked: [],
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the Sheets engine", () => {
  it("starts this window's formula worker as a module file and hands it to the preset", async () => {
    const container = document.createElement("div");
    const engine = await createSheetEngine(container);
    expect(FakeWorker.started).toHaveLength(1);
    const [worker] = FakeWorker.started;
    expect(new URL(String(worker.url)).pathname).toMatch(/\/formulaWorker\.ts$/);
    expect(worker.options).toEqual({ type: "module" });
    expect(u.presetConfig).toMatchObject({ container, workerURL: worker });
    engine.destroy();
  });

  it("terminates the worker after Univer is disposed: Univer does not own a worker it was handed", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.destroy();
    expect(FakeWorker.started[0].terminated).toBe(true);
    expect(u.order).toEqual(["univer.dispose", "worker.terminate"]);
  });

  it("waits for the latest calculation before it snapshots the workbook for a save", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    expect(await engine.snapshot()).toBeNull();
    expect(u.waits).toEqual([]);

    engine.loadWorkbook({ id: "wb" });
    let finish = () => {};
    u.calculation = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const pending = engine.snapshot();
    await Promise.resolve();
    expect(u.waits).toEqual([CALCULATION_WAIT_MS]);
    expect(u.saved).toBe(0);
    finish();
    expect(await pending).toEqual({ id: "wb", sheetOrder: [] });
    expect(u.order).toEqual(["wait", "save"]);
  });

  it("fails the snapshot, writing nothing, when formulas are still calculating at the limit", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    u.calculation = Promise.reject(new Error("Calculation end timeout"));
    await expect(engine.snapshot()).rejects.toThrow("Calculation end timeout");
    expect(u.saved).toBe(0);
  });

  it("makes a save during the first calculation wait for it, through an edit that restarts it, and write the values it computed", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    start();
    expect(engine.firstCalculationPending()).toBe(true);
    const pending = engine.snapshot();
    end(STOPPED);
    start();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(u.saved).toBe(0);
    u.values = "computed";
    end(SUCCESS);
    expect(await pending).toEqual({ id: "wb", sheetOrder: [], values: "computed" });
    expect(engine.firstCalculationPending()).toBe(false);
  });

  it("does not wait for the first calculation once it is done, only for the latest one", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    start();
    end(SUCCESS);
    start();
    expect(engine.firstCalculationPending()).toBe(false);
    await engine.snapshot();
    expect(u.waits).toEqual([CALCULATION_WAIT_MS]);
  });

  const sheetsOf = (...cellData: Record<number, Record<number, ICellData>>[]) =>
    Object.fromEntries(
      cellData.map((cells, i) => [`s${i + 1}`, { id: `s${i + 1}`, name: `Sheet${i + 1}`, cellData: cells }]),
    ) as unknown as IWorkbookData["sheets"];

  it("hands out a snapshot in which each cell of a fill has its own formula", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    u.sheets = sheetsOf({ 0: { 3: { f: "=B1", si: "a" } }, 2: { 3: { si: "a", v: 120 }, 4: { si: "a" } } });
    const snapshot = await engine.snapshot();
    expect(snapshot?.sheets.s1.cellData).toMatchObject({
      0: { 3: { f: "=B1" } },
      2: { 3: { f: "=B1 moved 0 right and 2 down", v: 120 }, 4: { f: "=B1 moved 1 right and 2 down" } },
    });
  });

  it("fails the snapshot when a filled cell's formula is nowhere in the workbook", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    u.sheets = sheetsOf({ 2: { 3: { si: "gone", v: 120 } } });
    await expect(engine.snapshot()).rejects.toThrow(LostFormulaError);
  });

  describe("with an array formula", () => {
    const first = (v: number) => ({ f: "=B1:B2*2", v, ref: "A1:A2" });
    const opened = (v: number) => ({
      id: "wb",
      sheetOrder: ["s1"],
      sheets: sheetsOf({ 0: { 0: first(v) }, 1: { 0: { v: v * 2 } } }),
    });
    const range = { startRow: 0, startColumn: 0, endRow: 1, endColumn: 0 };

    it("opens it with the other cells empty, and saves it with their values", async () => {
      const engine = await createSheetEngine(document.createElement("div"));
      engine.loadWorkbook(opened(10));
      expect(u.created[0].sheets?.s1.cellData).toEqual({ 0: { 0: first(10) }, 1: {} });
      u.sheets = sheetsOf({ 0: { 0: first(10) } });
      expect((await engine.snapshot())?.sheets.s1.cellData).toEqual({ 0: { 0: first(10) }, 1: { 0: { v: 20, t: 2 } } });
    });

    it("saves the values that were calculated last", async () => {
      const engine = await createSheetEngine(document.createElement("div"));
      engine.loadWorkbook(opened(10));
      await Promise.resolve();
      u.commandListener!({
        type: 2,
        id: SET_ARRAYS,
        params: {
          arrayFormulaRange: { wb: { s1: { 0: { 0: range } } } },
          arrayFormulaCellData: { wb: { s1: { 0: { 0: { v: 11, t: 2 } }, 1: { 0: { v: 22, t: 2 } } } } },
        },
      });
      u.sheets = sheetsOf({ 0: { 0: first(11) } });
      expect((await engine.snapshot())?.sheets.s1.cellData).toEqual({ 0: { 0: first(11) }, 1: { 0: { v: 22, t: 2 } } });
    });

    describe("that has one result", () => {
      const ALL = { startRow: 0, startColumn: 0, endRow: 1, endColumn: 0 };
      const RECALCULATE = "formula.mutation.set-trigger-formula-calculation-start";
      const formula = (v: number) => ({ f: "=SUM(B1:B2)", v, t: 2, ref: "A1:A2" });
      const file = (v: number) => ({
        id: "wb",
        sheetOrder: ["s1"],
        sheets: sheetsOf({ 0: { 0: formula(v) }, 1: { 0: { v, t: 2 } } }),
      });
      const calculated = (v: number) => {
        u.sheets = sheetsOf({ 0: { 0: formula(v) } });
        u.commandListener?.({ type: 2, id: SET_ARRAYS, params: {} });
        u.commandListener?.({ type: 2, id: "sheet.mutation.set-range-values", params: {} });
        vi.runAllTimers();
      };
      const results = (v: number) => ({
        id: SET_ARRAYS,
        params: {
          arrayFormulaRange: { wb: { s1: { 0: { 0: ALL } } } },
          arrayFormulaCellData: { wb: { s1: { 0: { 0: { v, t: 2 } }, 1: { 0: { v, t: 2 } } } } },
        },
      });
      const recalculation = (...values: number[]) => ({
        id: RECALCULATE,
        params: { dirtyRanges: values.map((v) => expect.objectContaining({ range: ALL, result: { v, t: 2 } })) },
      });

      beforeEach(() => void vi.useFakeTimers());
      afterEach(() => void vi.useRealTimers());

      const opened = async (v: number) => {
        const engine = await createSheetEngine(document.createElement("div"));
        engine.loadWorkbook(file(v));
        u.sheets = sheetsOf({ 0: { 0: formula(v) } });
        await Promise.resolve();
        vi.runAllTimers();
        return engine;
      };

      it("computes nothing on opening when the file has it in every cell", async () => {
        await opened(6);
        expect(u.asked).toEqual([]);
      });

      it("fills the range after a calculation, and computes what reads it once for each new result", async () => {
        await opened(6);
        calculated(9);
        expect(u.asked).toEqual([results(9), recalculation(6, 9)]);
        u.asked = [];
        calculated(9);
        expect(u.asked).toEqual([results(9)]);
      });

      it("goes on doing so for as many changes as a person makes", async () => {
        await opened(0);
        for (let v = 1; v <= 10; v++) {
          u.asked = [];
          u.commandListener?.({ type: 0, id: "sheet.command.set-range-values" });
          calculated(v);
          expect(u.asked).toEqual([results(v), recalculation(v - 1, v)]);
        }
      });

      it("forgets the workbook before", async () => {
        const engine = await opened(6);
        engine.loadWorkbook(file(8));
        u.sheets = sheetsOf({ 0: { 0: formula(8) } });
        await Promise.resolve();
        await Promise.resolve();
        vi.runAllTimers();
        expect(u.asked).toEqual([]);
      });

      it("does nothing more when the window has closed", async () => {
        const engine = await opened(6);
        u.sheets = sheetsOf({ 0: { 0: formula(9) } });
        u.commandListener?.({ type: 2, id: SET_ARRAYS, params: {} });
        u.commandListener?.({ type: 2, id: "sheet.mutation.set-range-values", params: {} });
        engine.destroy();
        vi.runAllTimers();
        expect(u.asked).toEqual([]);
      });
    });

    it("saves a second workbook with its own arrays, and one without arrays with none", async () => {
      const engine = await createSheetEngine(document.createElement("div"));
      engine.loadWorkbook(opened(10));
      await engine.snapshot();
      engine.loadWorkbook(opened(30));
      u.sheets = sheetsOf({ 0: { 0: first(30) } });
      expect((await engine.snapshot())?.sheets.s1.cellData?.[1]).toEqual({ 0: { v: 60, t: 2 } });
      engine.loadWorkbook({ id: "wb" });
      u.sheets = sheetsOf({ 0: { 0: { f: "=B1", v: 1 } } });
      expect((await engine.snapshot())?.sheets.s1.cellData).toEqual({ 0: { 0: { f: "=B1", v: 1 } } });
    });
  });

  it("forgets that a sheet was very hidden once it was shown, and only then", async () => {
    const engine = await createSheetEngine(document.createElement("div"));
    engine.loadWorkbook({ id: "wb" });
    const marked = () => ({ hidden: 1, custom: { veryHidden: true, summaryBelow: false } });
    u.sheets = sheetsOf({}, {});
    Object.assign(u.sheets.s1, marked());
    Object.assign(u.sheets.s2, marked());
    const hide = (subUnitId: string, hidden: 0 | 1) =>
      u.commandListener!({ type: 2, id: "sheet.mutation.set-worksheet-hidden", params: { subUnitId, hidden } });
    hide("s1", 0);
    hide("s1", 1);
    hide("s2", 1);
    const sheets = (await engine.snapshot())?.sheets;
    expect(sheets?.s1.custom).toEqual({ summaryBelow: false });
    expect(sheets?.s2.custom).toEqual({ veryHidden: true, summaryBelow: false });

    engine.loadWorkbook({ id: "wb" });
    Object.assign(u.sheets.s1, marked());
    expect((await engine.snapshot())?.sheets.s1.custom).toMatchObject({ veryHidden: true });
  });

  const lines = (...text: string[]) => {
    const ends = text.map((_, i) => text.slice(0, i + 1).join("\r").length);
    return {
      id: "d",
      documentStyle: {},
      body: { dataStream: `${text.join("\r")}\r\n`, paragraphs: ends.map((startIndex) => ({ startIndex })) },
    };
  };

  it("fits the rows whose text wraps or has lines once each sheet is first shown, and counts no edit", async () => {
    vi.useFakeTimers();
    try {
      const engine = await createSheetEngine(document.createElement("div"));
      const wraps = { tb: 3 };
      engine.loadWorkbook({
        id: "wb",
        styles: { wrapped: wraps, bold: { bl: 1 } },
        sheetOrder: ["s1", "s2", "s3"],
        sheets: sheetsOf(
          { 0: { 0: { v: "short" } }, 2: { 0: { v: "x" }, 1: { v: "two\nlines", s: wraps } } },
          { 4: { 0: { v: "long", s: "wrapped" } }, 5: { 0: { v: "bold", s: "bold" } } },
          { 0: { 0: { v: "one line" }, 1: { p: lines("bold word") } }, 7: { 0: { p: lines("one", "two") } } },
        ),
      });
      expect(u.fitted).toEqual([]);
      vi.runAllTimers();
      expect(u.fitted).toEqual([["s1", 2]]);

      const show = (subUnitId: string) =>
        u.commandListener!({ type: 1, id: "sheet.operation.set-worksheet-active", params: { subUnitId } });
      show("s2");
      expect(u.fitted).toEqual([
        ["s1", 2],
        ["s2", 4],
      ]);
      for (const id of ["s3", "s1", "s2", "s3"]) show(id);
      expect(u.fitted.slice(2)).toEqual([["s3", 7]]);
      expect(engine.editCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives the formula bar words for its progress", async () => {
    await createSheetEngine(document.createElement("div"));
    const enUS = u.options!.locales.enUS as typeof PROGRESS_STRINGS;
    expect(enUS["sheets-formula"].progress).toEqual({
      analyzing: "Analyzing formulas",
      calculating: "Calculating",
      "array-analysis": "Analyzing array formulas",
      "array-calculation": "Calculating array formulas",
      done: "Done",
    });
  });

  it("fits the rows of the first sheet that isn't hidden, since that is the one shown", async () => {
    vi.useFakeTimers();
    try {
      const engine = await createSheetEngine(document.createElement("div"));
      const sheets = sheetsOf({ 1: { 0: { p: lines("a", "b") } } }, { 3: { 0: { p: lines("c", "d") } } });
      sheets.s1.hidden = 1;
      engine.loadWorkbook({ id: "wb", sheetOrder: ["s1", "s2"], sheets });
      vi.runAllTimers();
      expect(u.fitted).toEqual([["s2", 3]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts what an undo or a redo takes back as an edit, and one with nothing to take back as none", async () => {
    vi.useFakeTimers();
    try {
      const engine = await createSheetEngine(document.createElement("div"));
      engine.loadWorkbook({ id: "wb" });
      vi.runAllTimers();
      const run = (trigger: string, ...mutations: string[]) => {
        for (const id of mutations) u.commandListener!({ type: 2, id, params: { trigger } });
        u.commandListener!({ type: 0, id: trigger });
      };
      run("univer.command.undo");
      run("univer.command.undo", "doc.mutation.rich-text-editing");
      expect(engine.editCount()).toBe(0);
      run("univer.command.undo", "sheet.mutation.set-worksheet-col-width");
      expect(engine.editCount()).toBe(1);
      run("univer.command.redo", "sheet.mutation.set-worksheet-col-width");
      expect(engine.editCount()).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts commands as edits, and never the mutations recalculation sends back", async () => {
    vi.useFakeTimers();
    try {
      const engine = await createSheetEngine(document.createElement("div"));
      const edits: number[] = [];
      engine.onEdit(() => edits.push(engine.editCount()));
      engine.loadWorkbook({ id: "wb" });
      u.commandListener!({ type: 2, id: "sheet.command.set-range-values" });
      vi.runAllTimers();
      u.commandListener!({ type: 2, id: "sheet.mutation.set-formula-calculation-result" });
      u.commandListener!({ type: 2, id: "sheet.mutation.set-range-values" });
      expect(edits).toEqual([]);
      u.commandListener!({ type: 1, id: "sheet.command.set-range-values" });
      expect(edits).toEqual([1]);
    } finally {
      vi.useRealTimers();
    }
  });
});
