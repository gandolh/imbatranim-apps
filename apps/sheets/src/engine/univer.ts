import type { IWorkbookData } from "@univerjs/presets";
import { trackFirstCalculation, type CalculationEvents } from "./firstCalculation";

type UniverWorkbook = { dispose: () => void; save: () => IWorkbookData };
type UniverCommand = { type: number; id: string };
type UniverApi = {
  createWorkbook: (data: Partial<IWorkbookData>) => UniverWorkbook;
  onCommandExecuted: (cb: (command: UniverCommand) => void) => { dispose: () => void };
  getFormula: () => CalculationEvents & {
    onCalculationResultApplied: (timeout?: number) => Promise<void>;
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

  const commandSub = univerAPI.onCommandExecuted((command) => {
    if (typeof command.id === "string" && command.id.startsWith("sheet.command.") && !suppressEdits) {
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
      workbook = univerAPI.createWorkbook(data);
      setTimeout(() => {
        suppressEdits = false;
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
      return workbook?.save() ?? null;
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
