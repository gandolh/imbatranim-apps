import type { SortMode, Todo } from "./types";

function compareDue(a: Todo, b: Todo): number {
  if (a.dueAt === null && b.dueAt === null) return 0;
  if (a.dueAt === null) return 1;
  if (b.dueAt === null) return -1;
  return a.dueAt - b.dueAt;
}

function comparePriority(a: Todo, b: Todo): number {
  return Number(b.priority) - Number(a.priority);
}

function compareStable(a: Todo, b: Todo): number {
  return a.position - b.position || a.id - b.id;
}

export function sortTodos(todos: Todo[], mode: SortMode): Todo[] {
  const copy = [...todos];
  switch (mode) {
    case "manual":
      return copy.sort(compareStable);
    case "due":
      return copy.sort((a, b) => comparePriority(a, b) || compareDue(a, b) || compareStable(a, b));
    case "created":
      return copy.sort(
        (a, b) =>
          comparePriority(a, b) ||
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
          compareStable(a, b),
      );
  }
}

export function canReorder(mode: SortMode): boolean {
  return mode === "manual";
}

export const SORT_LABELS: Record<SortMode, string> = {
  manual: "My order",
  due: "Due date",
  created: "Oldest first",
};

export const SORT_MODES: SortMode[] = ["manual", "due", "created"];
