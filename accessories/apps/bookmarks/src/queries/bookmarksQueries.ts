import { useEffect, useMemo, useState } from "react";
import { useSystem, type SystemHandle } from "@imbatranim/ui";
import {
  action,
  createDataStore,
  dataOf,
  useDataStore,
  type Action,
} from "../../../../../packages/shared/src/dataStore";
import { bookmarkFiles } from "../store/bookmarkFiles";
import * as ops from "../store/bookmarkOps";
import type { BookmarkGroup, CreateGroupInput, CreateLinkInput, UpdateGroupInput, UpdateLinkInput } from "../types";
import type { ParsedFolder } from "../netscape";

export const bookmarkStore = createDataStore<BookmarkGroup[]>(bookmarkFiles);

function reportFailure(system: SystemHandle, actionName: string): void {
  system.notify({
    title: `Could not ${actionName}`,
    body: "The change was not saved.",
    level: "error",
  });
}

export function peekGroups(): BookmarkGroup[] {
  return bookmarkStore.get() ?? [];
}

export function useBookmarkGroupsQuery(): {
  data: BookmarkGroup[] | undefined;
  isPending: boolean;
} {
  const system = useSystem();
  const { data, isPending } = useDataStore(bookmarkStore, system, {
    onLoadFailed: (err) =>
      system.notify({
        title: "Could not read your bookmarks",
        body: err instanceof Error ? err.message : String(err),
        level: "error",
      }),
  });
  const groups = useMemo(() => (data ? ops.ordered(data) : undefined), [data]);
  return { data: groups, isPending };
}

export function useBrowserAvailable(): boolean {
  const system = useSystem();
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    system.http
      .get<{ origin: string | null }>("/browser/config")
      .then((r) => {
        if (live) setOrigin(r.data.origin);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [system]);
  return Boolean(origin);
}

function useChange<V, R>(
  change: (groups: BookmarkGroup[], vars: V) => { next: BookmarkGroup[]; result: R },
  onError: (system: SystemHandle) => void,
): Action<V, R> {
  const system = useSystem();
  return useMemo(
    () =>
      action(
        (vars: V) => bookmarkStore.change(dataOf(system), (groups) => change(groups, vars)),
        () => onError(system),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [system],
  );
}

const failed = (actionName: string) => (system: SystemHandle) => reportFailure(system, actionName);

export function useCreateGroupMutation() {
  return useChange((g, input: CreateGroupInput) => ops.createGroup(g, input), failed("create that folder"));
}

export function useUpdateGroupMutation() {
  return useChange(
    (g, { id, data }: { id: number; data: UpdateGroupInput }) => ops.updateGroup(g, id, data),
    failed("save that folder"),
  );
}

export function useDeleteGroupMutation() {
  return useChange((g, id: number) => ops.deleteGroup(g, id), failed("delete that folder"));
}

export function useCreateLinkMutation() {
  return useChange((g, input: CreateLinkInput) => ops.createLink(g, input), failed("add that bookmark"));
}

export function useUpdateLinkMutation() {
  return useChange(
    (g, { id, data }: { id: number; data: UpdateLinkInput }) => ops.updateLink(g, id, data),
    failed("save that bookmark"),
  );
}

export function useDeleteLinkMutation() {
  return useChange((g, id: number) => ops.deleteLink(g, id), failed("delete that bookmark"));
}

export function useImportMutation() {
  return useChange(
    (g, { folders, parentId }: { folders: ParsedFolder[]; parentId?: number }) => ops.importTree(g, folders, parentId),
    (system) =>
      system.notify({
        title: "Import failed",
        body: "No bookmarks were added.",
        level: "error",
      }),
  );
}
