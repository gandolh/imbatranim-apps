import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { JSX } from "react";
import {
  Button,
  ContextMenu,
  useElementSize,
  useFileDialog,
  useOpenIntent,
  useUnsavedGuard,
  type OpenedFile,
} from "@imbatranim/ui";
import { usePhone } from "@imbatranim-office/shared";
import { Download, Ellipsis, FileText, PanelRight } from "lucide-react";
import { ReaderContext, useReader } from "./app/context";
import { useEditor } from "./editor/context";
import { useReaderController } from "./app/useReaderController";
import { useReplaceGate, type ReplaceLoad } from "./app/useReplaceGate";
import { EmptyState } from "./app/EmptyState";
import { StatusBand, TopBar } from "./shell/TopBar";
import { SidePanel } from "./shell/SidePanel";
import type { SidePanelTab } from "./shell/SidePanel";
import { ToolToggle } from "./shell/ToolButton";
import { AnnotatePanel, ToolsBottomBar, ToolsStrip } from "./shell/Tools";
import { Reader } from "./reader/Reader";
import { EditorProvider } from "./editor/EditorProvider";
import { FormsPanel, OrganizeView, SignatureDialog } from "./lazy";

const DOCK_WIDTH = 1100;

function UnsavedCloseGuard(): JSX.Element {
  const { dirty, docName } = useReader();
  const { saveToDisk } = useEditor();
  const unsavedDialog = useUnsavedGuard(dirty, docName, saveToDisk);
  return <>{unsavedDialog}</>;
}

export function Pdf({ windowId: _windowId }: { windowId: string }): JSX.Element {
  const ctrl = useReaderController();
  return (
    <ReaderContext.Provider value={ctrl}>
      <EditorProvider>
        <UnsavedCloseGuard />
        <PdfShell />
      </EditorProvider>
    </ReaderContext.Provider>
  );
}

const FORMS_TAB: SidePanelTab = {
  id: "forms",
  label: "Forms",
  icon: FileText,
  render: () => <FormsPanel />,
};

function PdfShell(): JSX.Element {
  const ctrl = useReader();
  const { saveToDisk, signDialogOpen, tool, exportCopy } = useEditor();
  const [root, attachRootSize] = useElementSize();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const attachRoot = useCallback(
    (el: HTMLDivElement | null) => {
      rootRef.current = el;
      attachRootSize(el);
    },
    [attachRootSize],
  );
  const phone = usePhone();
  const [panel, setPanel] = useState<boolean | null>(null);
  const [popover, setPopover] = useState(false);
  const [more, setMore] = useState<{ x: number; y: number } | null>(null);
  const { requestReplace, dialog: replaceDialog } = useReplaceGate(ctrl.dirty, ctrl.docName, saveToDisk);
  const source = useOpenIntent();
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  const openFromOs = ctrl.openFromOs;
  const loadSource = useCallback((file: OpenedFile) => openFromOs(file), [openFromOs]);

  const handledSource = useRef<OpenedFile | null>(null);
  const latestSource = useRef<OpenedFile | null>(null);
  useEffect(() => {
    latestSource.current = source;
    if (!source || handledSource.current === source) return;
    handledSource.current = source;
    requestReplace(() => loadSource(source));
  }, [source, requestReplace, loadSource]);

  const { openFile: pickFromOs } = useFileDialog();
  const pickFile = useCallback(() => {
    void (async () => {
      const before = latestSource.current;
      const choice = await pickFromOs({ extensions: ["pdf"] });
      if (choice && before && choice.root === before.root && choice.path === before.path) {
        requestReplace(() => loadSource(choice));
      }
    })();
  }, [pickFromOs, requestReplace, loadSource]);

  const takeFile = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      const load: ReplaceLoad = () => ctrl.openFile(file);
      requestReplace(load);
    },
    [ctrl, requestReplace],
  );

  const onDragEnter = useCallback((e: React.DragEvent) => {
    if (!Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }, []);
  const onDragOver = useCallback((e: React.DragEvent) => {
    if (Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  }, []);
  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }, []);
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const file = Array.from(e.dataTransfer.files).find((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
      takeFile(file);
    },
    [takeFile],
  );

  const [signMounted, setSignMounted] = useState(false);
  if (signDialogOpen && !signMounted) setSignMounted(true);

  const opened = ctrl.render !== null;
  const tools = ctrl.doc !== null;
  const docks = root.width === 0 || root.width >= DOCK_WIDTH;
  const markup = tool !== "select" && tool !== "sign";
  const docked = docks && tools && (panel ?? markup);
  const formatOpen = docks ? docked : popover;

  const formatToggle =
    opened && !phone ? (
      <ToolToggle
        icon={PanelRight}
        label={formatOpen ? "Hide format panel" : "Show format panel"}
        pressed={formatOpen}
        disabled={!tools}
        onPressedChange={(on) => (docks ? setPanel(on) : setPopover(on))}
      />
    ) : null;
  const moreButton =
    opened && phone ? (
      <Button
        variant="ghost"
        size="sm"
        className="h-target w-target rounded-control text-on-surface hover:bg-surface-container-high focus-visible:ring-primary justify-center border-transparent p-0 focus-visible:ring-2 focus-visible:ring-inset"
        aria-label="More"
        aria-haspopup="menu"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMore({ x: r.left, y: r.bottom });
        }}
      >
        <Ellipsis size={18} />
      </Button>
    ) : null;

  return (
    <>
      {replaceDialog}
      <div
        ref={attachRoot}
        className="bg-surface-container-low relative flex h-full min-h-0 flex-col overflow-hidden"
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <TopBar onOpenClick={pickFile} formatToggle={formatToggle} more={moreButton} />

        <div className="flex min-h-0 flex-1">
          {opened && !phone && ctrl.panelOpen && <SidePanel extraTabs={[FORMS_TAB]} />}

          <main className="flex min-h-0 min-w-0 flex-1 flex-col">
            {!opened ? (
              <EmptyState onOpenClick={pickFile} error={ctrl.error} loading={ctrl.loading} />
            ) : ctrl.mode === "organize" && tools ? (
              <div className="min-h-0 flex-1" data-slot="organize-view">
                <Suspense fallback={null}>
                  <OrganizeView />
                </Suspense>
              </div>
            ) : (
              <Reader />
            )}
          </main>

          {opened &&
            !phone &&
            (docked ? (
              <AnnotatePanel />
            ) : (
              <ToolsStrip
                enabled={tools}
                docks={docks}
                popoverOpen={popover}
                onPopoverChange={setPopover}
                onDock={() => setPanel(true)}
              />
            ))}
        </div>

        <StatusBand />
        {opened && phone && (
          <ToolsBottomBar enabled={tools} container={rootRef} pages={<SidePanel extraTabs={[FORMS_TAB]} inSheet />} />
        )}
        {more && (
          <ContextMenu
            x={more.x}
            y={more.y}
            label="More"
            onClose={() => setMore(null)}
            items={[
              { label: "Export a copy", onSelect: () => void exportCopy(), disabled: !tools },
              { type: "separator" },
              { label: "Fit width", onSelect: () => ctrl.setFitMode("width"), checked: ctrl.fitMode === "width" },
              { label: "Fit page", onSelect: () => ctrl.setFitMode("page"), checked: ctrl.fitMode === "page" },
            ]}
          />
        )}

        {signMounted && (
          <Suspense fallback={null}>
            <SignatureDialog />
          </Suspense>
        )}

        {dragging && (
          <div
            className="border-primary bg-surface/80 pointer-events-none absolute inset-2 z-50 grid place-items-center border-2 border-dashed backdrop-blur-sm"
            aria-hidden="true"
          >
            <div className="text-on-surface flex flex-col items-center gap-2">
              <Download size={34} strokeWidth={1.5} />
              <p className="font-ui text-body">Drop a PDF to open</p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
