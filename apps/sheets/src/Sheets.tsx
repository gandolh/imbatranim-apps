import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, FileWarning, Loader2, Save, Sheet as SheetIcon } from "lucide-react";
import {
  Button,
  Tooltip,
  fileName,
  reportFileFailure,
  reportFileRefusal,
  saveOverRead,
  useConfirm,
  useFileConflict,
  useFileDialog,
  useOpenIntent,
  useSaveHotkey,
  useSystem,
  useUnsavedGuard,
} from "@imbatranim/ui";
import { createSheetEngine, type SheetEngine } from "./engine/univer";
import { FirstCalculationTimeoutError } from "./engine/firstCalculation";
import { LostFormulaError } from "./engine/sharedFormulas";
import { retainXlsxWorker, univerToXlsx, xlsxToUniver } from "./engine/xlsxBridge";
import { csvToUniver, univerToCsv } from "./engine/csv";
import { lossyWarning, type LossyFeature } from "./engine/xlsxScan";
import { sniffReason, unsupportedReason } from "./engine/formats";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function Sheets({ windowId: _windowId }: { windowId: string }) {
  const system = useSystem();
  const source = useOpenIntent();

  const { openFile } = useFileDialog();
  const { confirm, confirmDialog } = useConfirm();
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SheetEngine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [waitingForFormulas, setWaitingForFormulas] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lossy, setLossy] = useState<LossyFeature[]>([]);
  const diskVersionRef = useRef<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pickFile = async () => {
    const choice = await openFile({ extensions: ["xlsx", "csv"] });
    if (choice && choice.root === source?.root && choice.path === source.path) setReloadKey((k) => k + 1);
  };
  const { ask: askConflict, dialog: conflictDialog } = useFileConflict();

  const name = source ? fileName(source.path, "workbook.xlsx") : "";
  const isCsv = /\.csv$/i.test(source?.path ?? "");
  const lossyNote = lossyWarning(lossy);

  const refusal = source ? unsupportedReason(source.path) : null;
  const sourceKey = source ? `${source.root}:${source.path}:${reloadKey}` : null;
  const [sniffed, setSniffed] = useState<{ key: string; reason: string } | null>(null);
  const refused = refusal ?? (sniffed && sniffed.key === sourceKey ? sniffed.reason : null);

  useEffect(() => {
    if (!refusal || !source) return;
    reportFileRefusal(system, refusal, { name: fileName(source.path, "workbook.xlsx") });
  }, [system, refusal, source]);

  useEffect(() => {
    if (!source || refusal) return;
    const container = containerRef.current;
    if (!container) return;
    const releaseWorker = retainXlsxWorker();
    let cancelled = false;
    let engine: SheetEngine | null = null;
    const csvFile = /\.csv$/i.test(source.path);
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const { bytes, version } = await system.fs.readWithVersion(source.root, source.path);
        if (cancelled) return;
        const why = csvFile ? null : sniffReason(new Uint8Array(bytes));
        if (why) {
          const docName = fileName(source.path, "workbook.xlsx");
          setSniffed({ key: `${source.root}:${source.path}:${reloadKey}`, reason: why });
          reportFileRefusal(system, why, { name: docName });
          return;
        }
        engine = await createSheetEngine(container, { dark: system.appearance.get().theme === "dark" });
        if (cancelled) {
          engine.destroy();
          return;
        }
        engineRef.current = engine;
        engine.onEdit(() => setDirty(true));
        diskVersionRef.current = version;

        if (csvFile) {
          engine.loadWorkbook(csvToUniver(decoder.decode(bytes), fileName(source.path, "Sheet1")));
          setLossy([]);
        } else {
          const { workbook, lossy: found } = await xlsxToUniver(bytes);
          if (cancelled) return;
          engine.loadWorkbook(workbook);
          setLossy(found);
          const warning = lossyWarning(found);
          if (warning) {
            system.notify({
              level: "warning",
              title: "Some of this workbook cannot be saved",
              body: `${fileName(source.path, "workbook.xlsx")}: ${warning}`,
            });
          }
        }
        setDirty(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            reportFileFailure(system, "open", err, {
              noun: "spreadsheet",
              name: fileName(source.path, "workbook.xlsx"),
            }),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      engineRef.current = null;
      engine?.destroy();
      releaseWorker();
    };
  }, [source, system, reloadKey, refusal]);

  const handleSave = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !source || saving) return;
    setSaving(true);
    setWaitingForFormulas(engine.firstCalculationPending());
    let snapshot: Awaited<ReturnType<SheetEngine["snapshot"]>>;
    try {
      snapshot = await engine.snapshot();
    } catch (err) {
      if (err instanceof FirstCalculationTimeoutError || err instanceof LostFormulaError) {
        system.notify({ level: "error", title: "Not saved", body: err.message });
        setError(err.message);
        setSaving(false);
        return;
      }
      setError(
        reportFileFailure(system, "save", err, {
          noun: "spreadsheet",
          name: fileName(source.path, isCsv ? "data.csv" : "workbook.xlsx"),
        }),
      );
      setSaving(false);
      return;
    } finally {
      setWaitingForFormulas(false);
    }
    setSaving(false);
    if (!snapshot) return;

    if (isCsv && (snapshot.sheetOrder?.length ?? 0) > 1) {
      const count = snapshot.sheetOrder.length;
      const firstId = snapshot.sheetOrder[0];
      const firstName = snapshot.sheets?.[firstId]?.name ?? "the first sheet";
      const ok = await confirm({
        title: "CSV saves one sheet only",
        message: `This workbook has ${count} sheets, but a CSV file holds only one. Saving will write "${firstName}" and discard the other ${count - 1}. To keep every sheet, save it as an .xlsx file instead.`,
        confirmLabel: "Save first sheet only",
        destructive: true,
      });
      if (!ok) return;
    }

    const savedAtEditCount = engine.editCount();
    setSaving(true);
    setError(null);
    try {
      const docName = fileName(source.path, isCsv ? "data.csv" : "workbook.xlsx");
      const bytes = isCsv ? encoder.encode(univerToCsv(snapshot)).slice().buffer : await univerToXlsx(snapshot);
      const result = await saveOverRead(
        system.fs,
        { root: source.root, path: source.path, name: docName },
        bytes,
        diskVersionRef.current,
        askConflict,
      );
      if (result.outcome === "cancel") return;
      if (result.outcome === "reload") {
        setReloadKey((k) => k + 1);
        return;
      }
      diskVersionRef.current = result.version;
      if (engine.editCount() === savedAtEditCount) setDirty(false);
    } catch (err) {
      setError(
        reportFileFailure(system, "save", err, {
          noun: "spreadsheet",
          name: fileName(source.path, isCsv ? "data.csv" : "workbook.xlsx"),
        }),
      );
    } finally {
      setSaving(false);
    }
  }, [source, saving, isCsv, confirm, system, askConflict]);

  useSaveHotkey(handleSave);

  useEffect(
    () => system.on("appearance-changed", ({ theme }) => engineRef.current?.setDark(theme === "dark")),
    [system],
  );

  const unsavedDialog = useUnsavedGuard(dirty, name, handleSave);

  if (source && refused) {
    return (
      <div className="bg-surface-container-low text-on-surface-variant flex h-full flex-col items-center justify-center gap-[8px] p-[24px] text-center">
        <FileWarning size={40} strokeWidth={1} className="text-error" />
        <span className="font-ui text-on-surface text-control font-semibold">{name}</span>
        <span className="font-ui text-control max-w-[320px]">{refused}</span>
        <Button
          size="sm"
          variant="primary"
          className="text-control h-[32px] gap-[8px] px-[12px] font-semibold"
          onClick={() => void pickFile()}
        >
          Open a spreadsheet instead
        </Button>
      </div>
    );
  }

  if (!source) {
    return (
      <div className="bg-surface-container-low text-on-surface-variant flex h-full flex-col items-center justify-center gap-[8px] p-[24px] text-center">
        <SheetIcon size={40} strokeWidth={1} />
        <h3 className="font-display text-headline text-on-surface m-0 font-bold">Nothing open</h3>
        <Button
          size="sm"
          variant="primary"
          className="text-control h-[32px] gap-[8px] px-[12px] font-semibold"
          onClick={() => void pickFile()}
        >
          Open a spreadsheet
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-low flex h-full flex-col">
      <div
        role="toolbar"
        aria-label="File"
        className="border-outline-variant bg-surface-container-low h-appbar max-[600px]:h-appbar-phone flex shrink-0 items-center gap-[4px] border-b px-[4px]"
      >
        <Tooltip content="Save (Ctrl+S)">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-control text-control text-on-surface hover:bg-surface-container-high active:bg-surface-container-highest focus-visible:ring-primary max-[600px]:h-target h-[32px] gap-[8px] border-transparent px-[12px] font-semibold hover:border-transparent focus-visible:ring-2 focus-visible:ring-inset"
            onClick={() => void handleSave()}
            disabled={saving || loading || !dirty}
          >
            {saving ? <Loader2 size={16} className="motion-safe:animate-spin" /> : <Save size={16} />}
            Save
          </Button>
        </Tooltip>

        {waitingForFormulas && (
          <span className="font-ui text-on-surface-variant text-label ml-1" role="status">
            Saving once the formulas finish calculating…
          </span>
        )}

        <div className="flex-1" />

        {error && <span className="text-error font-ui text-label mr-[8px] max-w-[280px] truncate">{error}</span>}
      </div>

      {lossyNote && (
        <div className="border-outline-variant bg-surface-container text-on-surface font-ui text-label flex items-start gap-2 border-b px-2 py-1.5">
          <AlertTriangle size={13} className="text-error mt-[1px] shrink-0" />
          <span className="min-w-0 flex-1">{lossyNote}</span>
          <button
            type="button"
            aria-label="Dismiss"
            className="text-on-surface-variant hover:text-on-surface shrink-0"
            onClick={() => setLossy([])}
          >
            ×
          </button>
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        {/* In the dark theme Univer leaves the open tab of a coloured sheet white. */}
        <div
          ref={containerRef}
          className="absolute inset-0 [.univer-dark_&_[data-u-comp=slide-tab-item][aria-selected=true]]:bg-(--univer-gray-700)! [.univer-dark_&_[data-u-comp=slide-tab-item][aria-selected=true]]:text-(--univer-white)!"
        />
        {loading && (
          <div className="bg-desk text-on-surface-variant font-ui text-control absolute inset-0 flex items-center justify-center gap-[8px]">
            <Loader2 size={16} className="motion-safe:animate-spin" />
            Loading spreadsheet…
          </div>
        )}
      </div>
      {confirmDialog}
      {unsavedDialog}
      {conflictDialog}
    </div>
  );
}
