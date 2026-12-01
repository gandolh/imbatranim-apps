import { useEffect } from "react";
import { useSystem } from "@imbatranim/ui";
import { dueLabel, isDateOnly, startOfDay } from "./due";
import { peekTodos } from "./queries/todosQueries";

const CHECK_INTERVAL_MS = 60_000;

const FIRE_WINDOW_MS = 90_000;

const notified = new Set<string>();
const MAX_NOTIFIED = 500;

function remember(key: string): void {
  if (notified.size >= MAX_NOTIFIED) {
    const oldest = notified.values().next().value;
    if (oldest !== undefined) notified.delete(oldest);
  }
  notified.add(key);
}

export function useTodoReminders(): void {
  const system = useSystem();
  useEffect(() => {
    function check() {
      const now = Date.now();
      for (const todo of peekTodos()) {
        if (todo.completed || todo.dueAt === null) continue;
        const dueAt = todo.dueAt;

        if (isDateOnly(todo.dueAt)) {
          const startOfDue = startOfDay(todo.dueAt);
          if (now < startOfDue || now > todo.dueAt) continue;
          const key = `${todo.id}:today`;
          if (notified.has(key)) continue;
          remember(key);
          void system.schedule.claim("todo", `${todo.id}:today`, dueAt).then((claimed) => {
            if (!claimed) return;
            system.notify({
              title: "Due today",
              body: todo.text,
              level: todo.priority ? "warning" : "info",
            });
          });
          continue;
        }

        if (now < todo.dueAt || now >= todo.dueAt + FIRE_WINDOW_MS) continue;
        const key = `${todo.id}:${todo.dueAt}`;
        if (notified.has(key)) continue;
        remember(key);
        void system.schedule.claim("todo", `${todo.id}:due`, dueAt).then((claimed) => {
          if (!claimed) return;
          system.notify({
            title: "Task due",
            body: `${todo.text} · ${dueLabel(dueAt, now)}`,
            level: todo.priority ? "warning" : "info",
          });
        });
      }
    }

    check();
    const id = setInterval(check, CHECK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [system]);
}
