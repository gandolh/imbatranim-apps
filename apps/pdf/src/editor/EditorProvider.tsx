import { useCallback, useMemo, useState } from "react";
import type { JSX, ReactNode } from "react";
import type { AnnotationSpec, Color, SignatureMark } from "@pdfcore/engine";
import { saveOverRead, useFileConflict, useSystem } from "@imbatranim/ui";
import { useReader } from "../app/context";
import { EditorContext } from "./context";
import type { AnnotateTool, EditorController } from "./types";

const DEFAULT_COLOR: Color = { r: 0.95, g: 0.72, b: 0.2 };

const msgOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function downloadBytes(bytes: Uint8Array, name: string): void {
  const buf = bytes.slice().buffer;
  const blob = new Blob([buf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/\.pdf$/i, "") || "document"}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function EditorProvider({ children }: { children: ReactNode }): JSX.Element {
  const system = useSystem();
  const ctrl = useReader();
  const {
    doc,
    docName,
    dirty,
    saveTarget,
    setSavedVersion,
    openFromOs,
    reloadDocument,
    markDirty,
    markSaved,
    editCount,
    openCount,
  } = ctrl;
  const { ask: askConflict, dialog: conflictDialog } = useFileConflict();

  const [tool, setToolState] = useState<AnnotateTool>("select");
  const [color, setColor] = useState<Color>(DEFAULT_COLOR);
  const [opacity, setOpacity] = useState(1);
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [signMark, setSignMark] = useState<SignatureMark | null>(null);
  const [signDialogOpen, setSignDialogOpen] = useState(false);
  const [signFieldName, setSignFieldName] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const [lastDoc, setLastDoc] = useState(doc);
  if (doc !== lastDoc) {
    setLastDoc(doc);
    setAddedIds(new Set());
    setSelectedId(null);
    setToolState("select");
    setSignMark(null);
  }

  const setTool = useCallback((next: AnnotateTool) => {
    setSelectedId(null);
    setToolState(next);
  }, []);

  const addAnnotation = useCallback(
    (spec: AnnotationSpec): string => {
      if (!doc) return "";
      const id = doc.annotate.add(spec);
      setAddedIds((prev) => new Set(prev).add(id));
      markDirty();
      return id;
    },
    [doc, markDirty],
  );

  const syncRaster = useCallback(async () => {
    if (!doc) return;
    setBusy(true);
    try {
      await doc.save();
      await reloadDocument();
      setAddedIds(new Set());
      markDirty();
    } finally {
      setBusy(false);
    }
  }, [doc, reloadDocument, markDirty]);

  const saveToDisk = useCallback(async () => {
    if (!doc || !dirty) return;
    setBusy(true);
    const editsBefore = editCount();
    const openedAs = openCount();
    const stillOpen = () => openCount() === openedAs;
    try {
      const bytes = await doc.save();
      await reloadDocument();
      setAddedIds(new Set());
      const settled = () => {
        if (stillOpen() && editCount() === editsBefore) markSaved();
      };
      if (!saveTarget) {
        downloadBytes(bytes, docName);
        settled();
        system.notify({
          level: "success",
          title: "Saved a copy",
          body: "This document has no file to write back to, so a copy was downloaded.",
        });
        return;
      }
      const result = await saveOverRead(
        system.fs,
        { root: saveTarget.root, path: saveTarget.path, name: docName || "document.pdf" },
        bytes,
        saveTarget.version,
        askConflict,
      );
      if (result.outcome === "cancel") return;
      if (result.outcome === "reload") {
        if (stillOpen()) await openFromOs(saveTarget);
        return;
      }
      if (stillOpen()) setSavedVersion(result.version);
      settled();
      system.notify({
        level: "success",
        title: "Saved",
        body: `“${docName}” written back to disk.`,
      });
    } catch (err) {
      system.notify({ level: "error", title: "Save failed", body: msgOf(err) });
    } finally {
      setBusy(false);
    }
  }, [
    doc,
    dirty,
    saveTarget,
    docName,
    reloadDocument,
    markSaved,
    editCount,
    openCount,
    setSavedVersion,
    openFromOs,
    askConflict,
    system,
  ]);

  const exportCopy = useCallback(async () => {
    if (!doc) return;
    try {
      if (!dirty && addedIds.size === 0) {
        downloadBytes(doc.bytes, docName);
        return;
      }
      setBusy(true);
      const bytes = await doc.save();
      await reloadDocument();
      setAddedIds(new Set());
      downloadBytes(bytes, docName);
    } catch (err) {
      system.notify({ level: "error", title: "Export failed", body: msgOf(err) });
    } finally {
      setBusy(false);
    }
  }, [doc, dirty, addedIds, docName, reloadDocument, system]);

  const deleteAnnotation = useCallback(
    async (id: string) => {
      if (!doc) return;
      doc.annotate.delete(id);
      setSelectedId((cur) => (cur === id ? null : cur));
      if (addedIds.has(id)) {
        setAddedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      } else {
        try {
          await syncRaster();
        } catch (err) {
          system.notify({ level: "error", title: "Delete failed", body: msgOf(err) });
        }
      }
    },
    [doc, addedIds, syncRaster, system],
  );

  const openSignDialog = useCallback(() => {
    setSignFieldName(null);
    setSignDialogOpen(true);
  }, []);
  const openSignDialogForField = useCallback((name: string) => {
    setSignFieldName(name);
    setSignDialogOpen(true);
  }, []);
  const closeSignDialog = useCallback(() => setSignDialogOpen(false), []);

  const applySignatureMark = useCallback(
    (mark: SignatureMark) => {
      setSignDialogOpen(false);
      if (signFieldName && doc) {
        doc.sign.fillSignatureField(signFieldName, mark);
        setSignFieldName(null);
        void syncRaster().catch((err) => system.notify({ level: "error", title: "Sign failed", body: msgOf(err) }));
        return;
      }
      setSignMark(mark);
      setTool("sign");
    },
    [doc, signFieldName, syncRaster, setTool, system],
  );

  const value = useMemo<EditorController>(
    () => ({
      tool,
      setTool,
      color,
      setColor,
      opacity,
      setOpacity,
      strokeWidth,
      setStrokeWidth,
      signMark,
      setSignMark,
      signDialogOpen,
      openSignDialog,
      openSignDialogForField,
      closeSignDialog,
      applySignatureMark,
      selectedId,
      setSelectedId,
      addAnnotation,
      deleteAnnotation,
      addedIds,
      syncRaster,
      saveToDisk,
      exportCopy,
      busy,
    }),
    [
      tool,
      setTool,
      color,
      opacity,
      strokeWidth,
      signMark,
      signDialogOpen,
      openSignDialog,
      openSignDialogForField,
      closeSignDialog,
      applySignatureMark,
      selectedId,
      addAnnotation,
      deleteAnnotation,
      addedIds,
      syncRaster,
      saveToDisk,
      exportCopy,
      busy,
    ],
  );

  return (
    <EditorContext.Provider value={value}>
      {conflictDialog}
      {children}
    </EditorContext.Provider>
  );
}
