import { useTodoReminders } from "./reminders";
import { useTodosQuery } from "./queries/todosQueries";

const TODOS_REFETCH_MS = 60_000;

export function TodoBackground() {
  useTodosQuery({ filter: "all", listId: null }, { refetchIntervalMs: TODOS_REFETCH_MS, quiet: true });
  useTodoReminders();
  return null;
}
