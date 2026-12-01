import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { UnsavedChangesDialog } from "@imbatranim/ui";

export type ReplaceLoad = () => Promise<void>;

export function useReplaceGate(
  dirty: boolean,
  name: string,
  save: () => Promise<void>,
): { requestReplace: (load: ReplaceLoad) => void; dialog: ReactNode } {
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  });

  const [pending, setPending] = useState<ReplaceLoad | null>(null);
  const [saving, setSaving] = useState(false);

  const requestReplace = useCallback((load: ReplaceLoad) => {
    if (!dirtyRef.current) {
      void load();
      return;
    }
    setPending(() => load);
  }, []);

  const verdictRef = useRef<((stillDirty: boolean) => void) | null>(null);
  const [verdictTick, setVerdictTick] = useState(0);
  useEffect(() => {
    const resolve = verdictRef.current;
    if (!resolve) return;
    verdictRef.current = null;
    resolve(dirty);
  }, [verdictTick, dirty]);

  const onSave = useCallback(async () => {
    const load = pending;
    setSaving(true);
    try {
      await save();
    } catch {
      // The save path reports its own failures; `dirty` decides.
    }
    const stillDirty = await new Promise<boolean>((resolve) => {
      verdictRef.current = resolve;
      setVerdictTick((t) => t + 1);
    });
    setSaving(false);
    setPending(null);
    if (!stillDirty && load) await load();
  }, [pending, save]);

  const onDiscard = useCallback(() => {
    const load = pending;
    setPending(null);
    if (load) void load();
  }, [pending]);

  const onCancel = useCallback(() => setPending(null), []);

  const dialog = (
    <UnsavedChangesDialog
      open={pending !== null}
      name={name || "This document"}
      onSave={() => void onSave()}
      saving={saving}
      onDiscard={onDiscard}
      onCancel={onCancel}
    />
  );
  return { requestReplace, dialog };
}
