import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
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
  type FileChoice,
} from "@imbatranim/ui";
import { folderOf } from "@imbatranim-office/shared";
import { NotAPresentationError } from "../engine/deck";
import { sniffReason, unsupportedReason } from "../engine/formats";
import { NotAZipError, PackageTooLargeError } from "../engine/zip";
import { DeckStore } from "../editor/store";

export type DeckFileState =
  | { kind: "empty" }
  | { kind: "refused"; name: string; message: string }
  | { kind: "loading"; name: string }
  | { kind: "failed"; name: string; message: string }
  | { kind: "open"; store: DeckStore };

export type DeckFile = {
  state: DeckFileState;
  name: string;
  saving: boolean;
  save: () => Promise<void>;
  saveAs: () => Promise<void>;
  open: () => Promise<void>;
  newDeck: () => Promise<void>;
  download: (() => void) | null;
  setBeforeSave: (fn: (() => void) | null) => void;
  dialogs: ReactNode;
};

const EXTENSIONS = ["pptx"];
const UNTITLED = "Untitled.pptx";
const NOUN = "presentation";

type Loaded = { store: DeckStore; key: string };

function withExtension(path: string): string {
  return unsupportedReason(path) === null ? path : `${path}.pptx`;
}

export function useDeckFile(): DeckFile {
  const system = useSystem();
  const source = useOpenIntent();
  const { openFile, saveFile } = useFileDialog();
  const { ask: askConflict, dialog: conflictDialog } = useFileConflict();
  const { confirm, confirmDialog } = useConfirm();

  const sourceKey = source ? `${source.root}:${source.path}` : null;
  const [target, setTarget] = useState<{ forKey: string | null; file: FileChoice | null } | null>(null);
  const file: FileChoice | null = useMemo(
    () =>
      target && target.forKey === sourceKey ? target.file : source ? { root: source.root, path: source.path } : null,
    [target, sourceKey, source],
  );

  const [reloadFrom, setReloadFrom] = useState<{ forKey: string | null; file: FileChoice } | null>(null);
  const reading: FileChoice | null = reloadFrom && reloadFrom.forKey === sourceKey ? reloadFrom.file : source;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [blank, setBlank] = useState<{ forKey: string | null; store: DeckStore } | null>(null);
  const [failure, setFailure] = useState<{
    key: string;
    kind: "refused" | "failed";
    message: string;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const versionRef = useRef<string | null>(null);
  const shownRef = useRef<DeckStore | null>(null);
  const writingRef = useRef<Promise<unknown>>(Promise.resolve());
  const beforeSave = useRef<(() => void) | null>(null);
  const setBeforeSave = useCallback((fn: (() => void) | null) => {
    beforeSave.current = fn;
  }, []);

  const name = file ? fileName(file.path, "presentation.pptx") : UNTITLED;
  const refusal = reading ? unsupportedReason(reading.path) : null;

  useEffect(() => {
    if (!reading || !refusal) return;
    reportFileRefusal(system, refusal, { name: fileName(reading.path) });
  }, [system, reading, refusal]);

  useEffect(() => {
    if (!reading || refusal) return;
    const key = `${reading.root}:${reading.path}#${reloadKey}`;
    let cancelled = false;
    const docName = fileName(reading.path, "presentation.pptx");
    const read = () => system.fs.readWithVersion(reading.root, reading.path);
    writingRef.current.then(read).then(
      ({ bytes, version }) => {
        if (cancelled) return;
        const data = new Uint8Array(bytes);
        const sniffed = sniffReason(data);
        if (sniffed) {
          setFailure({
            key,
            kind: "refused",
            message: reportFileRefusal(system, sniffed, { name: docName }),
          });
          return;
        }
        try {
          const store = DeckStore.open(data);
          versionRef.current = version;
          shownRef.current = store;
          setLoaded({ store, key });
          setFailure(null);
        } catch (err) {
          const known =
            err instanceof NotAZipError || err instanceof NotAPresentationError || err instanceof PackageTooLargeError;
          setFailure({
            key,
            kind: known ? "refused" : "failed",
            message: known
              ? reportFileRefusal(system, err.message, { name: docName })
              : reportFileFailure(system, "open", err, { noun: NOUN, name: docName }),
          });
        }
      },
      (err: unknown) => {
        if (!cancelled) {
          setFailure({
            key,
            kind: "failed",
            message: reportFileFailure(system, "open", err, { noun: NOUN, name: docName }),
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [system, reading, refusal, reloadKey]);

  const currentKey = reading ? `${reading.root}:${reading.path}#${reloadKey}` : null;
  const store: DeckStore | null =
    blank && blank.forKey === sourceKey ? blank.store : loaded && loaded.key === currentKey ? loaded.store : null;

  useSyncExternalStore(
    useCallback((l: () => void) => (store ? store.subscribe(l) : () => undefined), [store]),
    () => (store ? store.getVersion() : -1),
  );
  const dirty = store?.dirty ?? false;

  const state: DeckFileState = useMemo(() => {
    if (store) return { kind: "open", store };
    if (reading && refusal) return { kind: "refused", name, message: refusal };
    if (failure && failure.key === currentKey) return { kind: failure.kind, name, message: failure.message };
    if (reading) return { kind: "loading", name };
    return { kind: "empty" };
  }, [store, reading, refusal, failure, currentKey, name]);

  const saveAs = useCallback(async () => {
    if (!store || saving) return;
    beforeSave.current?.();
    const choice = await saveFile({
      title: "Save presentation as",
      suggestedName: name,
      extensions: EXTENSIONS,
      startIn: file ? folderOf(file) : undefined,
    });
    if (!choice) return;
    const path = withExtension(choice.path);
    const chosen = { root: choice.root, path };
    setSaving(true);
    try {
      const { bytes, token } = store.snapshot();
      const write = system.fs.upload(chosen.root, chosen.path, bytes, fileName(path));
      writingRef.current = write.catch(() => undefined);
      const written = await write;
      store.markSaved(token);
      if (path !== choice.path) system.fs.recordRecent(chosen.root, chosen.path);
      if (shownRef.current !== store) return;
      versionRef.current = written.version;
      setTarget({ forKey: sourceKey, file: chosen });
    } catch (err) {
      reportFileFailure(system, "save", err, { noun: NOUN, name: fileName(path) });
    } finally {
      setSaving(false);
    }
  }, [store, saving, saveFile, name, system, sourceKey, file]);

  const save = useCallback(async () => {
    if (!store || saving) return;
    beforeSave.current?.();
    if (!file) return saveAs();
    setSaving(true);
    try {
      const { bytes, token } = store.snapshot();
      const write = saveOverRead(
        system.fs,
        { root: file.root, path: file.path, name },
        bytes,
        versionRef.current,
        askConflict,
      );
      writingRef.current = write.catch(() => undefined);
      const result = await write;
      if (result.outcome === "saved") store.markSaved(token);
      if (result.outcome === "cancel" || shownRef.current !== store) return;
      if (result.outcome === "reload") {
        shownRef.current = null;
        setReloadFrom({ forKey: sourceKey, file });
        setBlank(null);
        setReloadKey((k) => k + 1);
        return;
      }
      versionRef.current = result.version;
    } catch (err) {
      reportFileFailure(system, "save", err, { noun: NOUN, name });
    } finally {
      setSaving(false);
    }
  }, [store, saving, file, sourceKey, saveAs, system, name, askConflict]);

  useSaveHotkey(save);
  const unsavedDialog = useUnsavedGuard(dirty, state.kind === "empty" ? "" : name, save);

  const open = useCallback(async () => {
    if (dirty) {
      const choice = await system.fs.pickOpen({
        title: "Open presentation",
        extensions: EXTENSIONS,
      });
      if (choice) {
        system.fs.recordRecent(choice.root, choice.path);
        await writingRef.current;
        system.intents.openApp(system.appId, { root: choice.root, openPath: choice.path });
      }
      return;
    }
    const choice = await openFile({ title: "Open presentation", extensions: EXTENSIONS });
    if (!choice) return;
    shownRef.current = null;
    setBlank(null);
    setTarget(null);
    setReloadFrom(null);
    setLoaded((last) => (last?.key === currentKey ? null : last));
    if (choice.root === source?.root && choice.path === source.path) setReloadKey((k) => k + 1);
  }, [dirty, openFile, system, source, currentKey]);

  const newDeck = useCallback(async () => {
    if (dirty) {
      const discard = await confirm({
        title: "New presentation",
        message: `Discard the unsaved changes to ${name} and start a new presentation?`,
        confirmLabel: "Discard",
        destructive: true,
      });
      if (!discard) return;
    }
    const next = DeckStore.blank();
    shownRef.current = next;
    setBlank({ forKey: sourceKey, store: next });
    setTarget({ forKey: sourceKey, file: null });
  }, [dirty, confirm, name, sourceKey]);

  const download = useMemo(() => {
    if (!file || (blank && blank.forKey === sourceKey && !target?.file)) return null;
    return () => {
      const a = document.createElement("a");
      a.href = system.fs.downloadUrl(file.root, file.path);
      a.download = fileName(file.path, "presentation.pptx");
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
  }, [file, blank, sourceKey, target, system]);

  return {
    state,
    name,
    saving,
    save,
    saveAs,
    open,
    newDeck,
    download,
    setBeforeSave,
    dialogs: (
      <>
        {unsavedDialog}
        {conflictDialog}
        {confirmDialog}
      </>
    ),
  };
}
