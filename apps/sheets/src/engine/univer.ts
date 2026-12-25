import type { ICellData, IWorkbookData, IWorksheetData } from "@univerjs/presets";
import { putArrays, SET_ARRAYS, takeSpilledValues, type Arrays } from "./arrays";
import { resolveStyle } from "./cellText";
import { trackFirstCalculation, type CalculationEvents } from "./firstCalculation";
import { expandSharedFormulas, type MoveFormula } from "./sharedFormulas";
import { forgetVeryHidden } from "./sheetLayout";

type UniverWorkbook = { dispose: () => void; save: () => IWorkbookData };
type UniverCommand = { type: number; id: string; params?: { subUnitId?: string; trigger?: string; hidden?: number } };
type UniverApi = {
  createWorkbook: (data: Partial<IWorkbookData>) => UniverWorkbook;
  onCommandExecuted: (cb: (command: UniverCommand) => void) => { dispose: () => void };
  executeCommand: (id: string, params: object) => Promise<boolean>;
  syncExecuteCommand: (id: string, params: object) => boolean;
  getFormula: () => CalculationEvents & {
    onCalculationResultApplied: (timeout?: number) => Promise<void>;
    moveFormulaRefOffset: MoveFormula;
  };
  toggleDarkMode?: (dark: boolean) => void;
};
type UniverInstance = { dispose: () => void };

export const CALCULATION_WAIT_MS = 120_000;

export const FIRST_CALCULATION_WAIT_MS = 15 * 60_000;

export const PROGRESS_STRINGS = {
  "sheets-formula": {
    progress: {
      analyzing: "Analyzing formulas",
      calculating: "Calculating",
      "array-analysis": "Analyzing array formulas",
      "array-calculation": "Calculating array formulas",
      done: "Done",
    },
  },
};

const FIT_ROWS = "sheet.operation.mark-dirty-row-auto-height";
const SHEET_SHOWN = "sheet.operation.set-worksheet-active";
const SHEET_HIDING = "sheet.mutation.set-worksheet-hidden";
const WRAP = 3;

function isEdit({ id, params }: UniverCommand): boolean {
  if (typeof id !== "string") return false;
  const takesBack = params?.trigger === "univer.command.undo" || params?.trigger === "univer.command.redo";
  return id.startsWith("sheet.command.") || (takesBack && !id.startsWith("doc."));
}

function rowsToFit(sheet: Partial<IWorksheetData>, styles: IWorkbookData["styles"] | undefined): number[] {
  const wraps = (cell: ICellData) =>
    resolveStyle(cell.s, styles)?.tb === WRAP || (cell.p?.body?.paragraphs?.length ?? 0) > 1;
  return Object.entries(sheet.cellData ?? {})
    .filter(([, row]) => Object.values(row as Record<string, ICellData>).some(wraps))
    .map(([row]) => Number(row));
}

export type SheetEngine = {
  loadWorkbook: (data: Partial<IWorkbookData>) => void;
  snapshot: () => Promise<IWorkbookData | null>;
  firstCalculationPending: () => boolean;
  onEdit: (cb: () => void) => void;
  editCount: () => number;
  setDark: (dark: boolean) => void;
  destroy: () => void;
};

export async function createSheetEngine(container: HTMLElement, { dark = false } = {}): Promise<SheetEngine> {
  const [{ createUniver, defaultTheme, LocaleType, merge }, sheetsCore, enUS] = await Promise.all([
    import("@univerjs/presets"),
    import("@univerjs/preset-sheets-core"),
    import("@univerjs/preset-sheets-core/locales/en-US"),
  ]);

  const formulaWorker = new Worker(new URL("./formulaWorker.ts", import.meta.url), {
    type: "module",
  });
  const { univer, univerAPI } = createUniver({
    locale: LocaleType.EN_US,
    locales: {
      [LocaleType.EN_US]: merge({}, enUS.default, PROGRESS_STRINGS),
    },
    theme: defaultTheme,
    darkMode: dark,
    presets: [
      sheetsCore.UniverSheetsCorePreset({
        container,
        workerURL: formulaWorker,
      }),
    ],
  }) as unknown as { univer: UniverInstance; univerAPI: UniverApi };

  const formula = univerAPI.getFormula();
  const firstCalculation = trackFirstCalculation(formula);
  let workbook: UniverWorkbook | null = null;
  let editListeners: Array<() => void> = [];
  let editCount = 0;
  let suppressEdits = true;

  let unfitted: Partial<IWorkbookData> = {};
  const unhidden = new Set<string>();
  let arrays: Arrays | null = null;

  const fitRows = (sheetId: string | undefined) => {
    const sheet = sheetId && unfitted.sheets?.[sheetId];
    if (!sheet) return;
    delete unfitted.sheets?.[sheetId];
    const ranges = rowsToFit(sheet, unfitted.styles).map((row) => ({
      startRow: row,
      endRow: row,
      startColumn: 0,
      endColumn: 0,
    }));
    if (ranges.length === 0) return;
    univerAPI.syncExecuteCommand(FIT_ROWS, { unitId: unfitted.id, subUnitId: sheetId, id: FIT_ROWS, ranges });
  };

  const commandSub = univerAPI.onCommandExecuted((command) => {
    const { subUnitId, hidden } = command.params ?? {};
    if (command.id === SET_ARRAYS) arrays = command.params as Arrays;
    if (command.id === SHEET_SHOWN) fitRows(subUnitId);
    if (command.id === SHEET_HIDING && !hidden && subUnitId) unhidden.add(subUnitId);
    if (isEdit(command) && !suppressEdits) {
      editCount++;
      editListeners.forEach((cb) => cb());
    }
  });

  return {
    setDark: (on) => univerAPI.toggleDarkMode?.(on),
    loadWorkbook: (data) => {
      workbook?.dispose();
      editCount = 0;
      suppressEdits = true;
      firstCalculation.reset();
      unhidden.clear();
      const spilled = takeSpilledValues(data);
      workbook = univerAPI.createWorkbook(data);
      // Not at once: Univer tells of the arrays of the workbook before only after this call, and would drop these.
      if (spilled) void univerAPI.executeCommand(SET_ARRAYS, spilled);
      unfitted = { ...data, sheets: { ...data.sheets } };
      setTimeout(() => {
        suppressEdits = false;
        fitRows(data.sheetOrder?.find((id) => !data.sheets?.[id]?.hidden));
      }, 0);
    },
    snapshot: async () => {
      if (!workbook) return null;
      await firstCalculation.whenDone(FIRST_CALCULATION_WAIT_MS);
      await formula.onCalculationResultApplied(CALCULATION_WAIT_MS);
      if (firstCalculation.pending()) {
        await firstCalculation.whenDone(FIRST_CALCULATION_WAIT_MS);
        await formula.onCalculationResultApplied(CALCULATION_WAIT_MS);
      }
      const snapshot = workbook?.save() ?? null;
      if (snapshot) {
        expandSharedFormulas(snapshot, formula.moveFormulaRefOffset.bind(formula));
        putArrays(snapshot, arrays);
        for (const id of unhidden) forgetVeryHidden(snapshot.sheets[id] ?? {});
      }
      return snapshot;
    },
    firstCalculationPending: () => workbook !== null && firstCalculation.pending(),
    onEdit: (cb) => {
      editListeners.push(cb);
    },
    editCount: () => editCount,
    destroy: () => {
      editListeners = [];
      commandSub.dispose();
      firstCalculation.dispose();
      workbook?.dispose();
      univer.dispose();
      formulaWorker.terminate();
    },
  };
}
