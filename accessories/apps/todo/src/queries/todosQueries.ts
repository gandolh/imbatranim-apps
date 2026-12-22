import { useMemo } from "react";
import { useSystem, type SystemHandle } from "@imbatranim/ui";
import {
  action,
  createDataStore,
  dataOf,
  useDataStore,
  type Action,
} from "../../../../../packages/shared/src/dataStore";
import { newId } from "../../../../../packages/shared/src/newId";
import { todoFiles, type TodoState } from "../store/todoFiles";
import * as ops from "../store/todoOps";
import type { Scope } from "../store/todoOps";
import type { Todo, TodoInput, TodoList, TodoPatch } from "../types";

export const todoStore = createDataStore<TodoState>(todoFiles);

export function peekTodos(): Todo[] {
  return todoStore.get()?.todos ?? [];
}

function reportFailure(system: SystemHandle, actionName: string): void {
  system.notify({
    title: `Could not ${actionName}`,
    body: "The change was not saved. Your list has been put back the way it was.",
    level: "error",
  });
}

function reportUnreadable(system: SystemHandle, err: unknown): void {
  system.notify({
    title: "Could not read your tasks",
    body: err instanceof Error ? err.message : String(err),
    level: "error",
  });
}

export function useTodosQuery(
  scope: Scope,
  options?: { refetchIntervalMs?: number; quiet?: boolean },
): { data: Todo[] | undefined; isPending: boolean } {
  const system = useSystem();
  const { data, isPending } = useDataStore(todoStore, system, {
    refreshMs: options?.refetchIntervalMs,
    onLoadFailed: options?.quiet ? undefined : (err) => reportUnreadable(system, err),
  });
  const { filter, listId } = scope;
  const todos = useMemo(() => (data ? ops.todosIn(data, { filter, listId }) : undefined), [data, filter, listId]);
  return { data: todos, isPending };
}

export function useListsQuery(): { data: TodoList[] | undefined } {
  const system = useSystem();
  const { data } = useDataStore(todoStore, system);
  return { data: data?.lists };
}

function useChange<V, R>(
  change: (state: TodoState, vars: V, id: number) => { next: TodoState; result: R },
  failure: string,
): Action<V, R> {
  const system = useSystem();
  return useMemo(
    () =>
      action(
        (vars: V) => {
          const id = newId();
          return todoStore.change(dataOf(system), (state) => change(state, vars, id));
        },
        () => reportFailure(system, failure),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [system],
  );
}

export function useCreateTodoMutation() {
  return useChange((s, input: TodoInput, id) => ops.createTodo(s, id, input), "add that task");
}

export function useUpdateTodoMutation() {
  return useChange(
    (s, { id, patch }: { id: number; patch: TodoPatch }) => ops.updateTodo(s, id, patch),
    "save that change",
  );
}

export function useDeleteTodoMutation() {
  return useChange((s, id: number) => ops.deleteTodo(s, id), "delete that task");
}

export function useReorderTodosMutation() {
  return useChange((s, ids: number[]) => ops.reorderTodos(s, ids), "save the new order");
}

export function useClearCompletedMutation() {
  return useChange((s, listId: number | null) => ops.clearCompleted(s, listId), "clear the completed tasks");
}

export function useCreateListMutation() {
  return useChange((s, name: string) => ops.createList(s, name), "create that list");
}

export function useRenameListMutation() {
  return useChange((s, { id, name }: { id: number; name: string }) => ops.renameList(s, id, name), "rename that list");
}

export function useDeleteListMutation() {
  return useChange((s, id: number) => ops.deleteList(s, id), "delete that list");
}

export type { TodoList };
