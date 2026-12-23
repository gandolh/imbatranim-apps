import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, CheckCheck, Edit2, FolderInput, ListPlus, Plus, Trash2, X } from "lucide-react";
import { ScrollArea, Select, Toggle, cn, useConfirm, usePrompt, useSystem } from "@imbatranim/ui";
import { TodoRow } from "./TodoRow";
import { hasHiddenSelection, pruneSelection } from "./bulkSelection";
import { dueAtFromInput, isOverdue } from "./due";
import { SORT_LABELS, SORT_MODES, canReorder, sortTodos } from "./sort";
import {
  useClearCompletedMutation,
  useCreateListMutation,
  useCreateTodoMutation,
  useDeleteListMutation,
  useDeleteTodoMutation,
  useListsQuery,
  useRenameListMutation,
  useReorderTodosMutation,
  useTodosQuery,
  useUpdateTodoMutation,
} from "./queries/todosQueries";
import type { Filter, SortMode, Todo as TodoItem } from "./types";

const FILTERS: Filter[] = ["all", "active", "completed"];

const EMPTY_MESSAGES: Record<Filter, string> = {
  all: "No tasks",
  active: "Nothing active",
  completed: "Nothing completed",
};

const CLOCK_TICK_MS = 60_000;

function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Todo({ windowId: _windowId }: { windowId: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [listId, setListId] = useState<number | null>(null);
  const [sort, setSort] = useState<SortMode>("manual");
  const [addText, setAddText] = useState("");
  const [addDue, setAddDue] = useState("");
  const [addDueOpen, setAddDueOpen] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const addInputRef = useRef<HTMLInputElement>(null);
  const now = useMinuteClock();
  const system = useSystem();

  const { confirm, confirmDialog } = useConfirm();
  const { prompt, promptDialog } = usePrompt();

  const scope = { filter, listId };
  const { data: serverItems, isPending } = useTodosQuery(scope);
  const { data: lists } = useListsQuery();

  const createTodo = useCreateTodoMutation();
  const updateTodo = useUpdateTodoMutation();
  const deleteTodo = useDeleteTodoMutation();
  const reorder = useReorderTodosMutation();
  const clearCompleted = useClearCompletedMutation();
  const createList = useCreateListMutation();
  const renameList = useRenameListMutation();
  const deleteList = useDeleteListMutation();

  const [items, setItems] = useState<TodoItem[]>([]);
  const [prevServerItems, setPrevServerItems] = useState(serverItems);
  if (serverItems !== prevServerItems) {
    setPrevServerItems(serverItems);
    setItems(serverItems ?? []);
  }

  const visible = useMemo(() => sortTodos(items, sort), [items, sort]);

  const visibleIds = useMemo(() => new Set(visible.map((t) => t.id)), [visible]);
  if (hasHiddenSelection(selected, visibleIds)) {
    setSelected(pruneSelection(selected, visibleIds));
  }

  const reorderable = canReorder(sort);
  const knowsCompletedCount = filter !== "active";
  const completedCount = items.filter((t) => t.completed).length;
  const overdueCount = items.filter((t) => isOverdue(t, now)).length;

  function handleDragEnd(fromIndex: number, toIndex: number) {
    const next = [...visible];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setItems(next);
    reorder.mutate(next.map((t) => t.id));
  }

  function handleAdd() {
    const text = addText.trim();
    if (!text) return;
    createTodo.mutate(
      { text, dueAt: addDue ? dueAtFromInput(addDue) : null, listId },
      { onError: () => setAddText((typed) => typed || text) },
    );
    setAddText("");
    addInputRef.current?.focus();
  }

  async function handleClearCompleted() {
    if (knowsCompletedCount && completedCount === 0) return;
    const ok = await confirm({
      title: "Clear completed",
      message: knowsCompletedCount
        ? `Delete ${completedCount} completed task${completedCount === 1 ? "" : "s"}${listId === null ? "" : " in this list"}? This cannot be undone.`
        : `Delete every completed task${listId === null ? "" : " in this list"}? This cannot be undone.`,
      destructive: true,
    });
    if (!ok) return;
    clearCompleted.mutate(listId, {
      onSuccess: ({ deleted }) => {
        if (deleted === 0) {
          system.notify({
            title: "Nothing to clear",
            body: "There were no completed tasks here.",
            level: "info",
          });
        } else if (!knowsCompletedCount) {
          system.notify({
            title: "Completed tasks cleared",
            body: `${deleted} task${deleted === 1 ? "" : "s"} deleted.`,
            level: "success",
          });
        }
      },
    });
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return;
    const ok = await confirm({
      title: "Delete tasks",
      message: `Delete ${selected.size} selected task${selected.size === 1 ? "" : "s"}? This cannot be undone.`,
      destructive: true,
    });
    if (!ok) return;
    for (const id of selected) deleteTodo.mutate(id);
    setSelected(new Set());
    setSelectMode(false);
  }

  async function handleBulkMove() {
    if (selected.size === 0) return;
    const options = [
      { id: "none", label: "No list" },
      ...(lists ?? []).map((l) => ({ id: String(l.id), label: l.name })),
    ];
    const picked = await prompt({
      title: `Move ${selected.size} task${selected.size === 1 ? "" : "s"}`,
      message: `Type a list name to file them under: ${options.map((o) => o.label).join(", ")}`,
      placeholder: options[1]?.label ?? "No list",
      confirmLabel: "Move",
    });
    const name = picked?.trim();
    if (!name) return;
    const match = options.find((o) => o.label.toLowerCase() === name.toLowerCase());
    if (!match) {
      system.notify({ title: "No such list", body: name, level: "error" });
      return;
    }
    const target = match.id === "none" ? null : Number(match.id);
    for (const id of selected) updateTodo.mutate({ id, patch: { listId: target } });
    setSelected(new Set());
    setSelectMode(false);
  }

  function handleBulkComplete() {
    for (const id of selected) updateTodo.mutate({ id, patch: { completed: true } });
    setSelected(new Set());
    setSelectMode(false);
  }

  async function handleNewList() {
    const name = await prompt({
      title: "New list",
      message: "Tasks can be filed under one list.",
      placeholder: "Work",
      confirmLabel: "Create",
    });
    if (!name?.trim()) return;
    createList.mutate(name.trim(), { onSuccess: (created) => setListId(created.id) });
  }

  async function handleRenameList() {
    const current = lists?.find((l) => l.id === listId);
    if (!current) return;
    const name = await prompt({
      title: "Rename list",
      message: "List name",
      initialValue: current.name,
      confirmLabel: "Rename",
    });
    if (name === null || name === current.name) return;
    renameList.mutate({ id: current.id, name });
  }

  async function handleDeleteList() {
    const current = lists?.find((l) => l.id === listId);
    if (!current) return;
    const ok = await confirm({
      title: "Delete list",
      message: `Delete “${current.name}”? Its tasks are kept and become unfiled.`,
      destructive: true,
    });
    if (!ok) return;
    deleteList.mutate(current.id, {
      onSuccess: (result) => {
        setListId(null);
        if (result.unfiled > 0) {
          system.notify({
            title: "List deleted",
            body: `${result.unfiled} task${result.unfiled === 1 ? "" : "s"} kept, now unfiled.`,
            level: "info",
          });
        }
      },
    });
  }

  function toggleSelected(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const tab =
    "font-ui flex h-full items-center px-2.5 text-control capitalize whitespace-nowrap outline-none focus-visible:ring-primary focus-visible:ring-2 focus-visible:ring-inset";

  return (
    <div className="bg-surface-container-lowest flex h-full flex-col">
      <div className="border-outline-variant bg-surface-container-low min-h-appbar flex shrink-0 flex-wrap items-center gap-[4px] border-b px-[6px] py-[6px]">
        <button
          type="button"
          onClick={() => setListId(null)}
          className={cn(
            "focus-visible:ring-primary font-ui rounded-control text-control h-[28px] border px-[8px] outline-none focus-visible:ring-2 focus-visible:ring-inset",
            listId === null
              ? "border-primary bg-primary-container text-on-primary-container focus-visible:ring-on-primary-container!"
              : "border-outline-variant text-on-surface-variant hover:text-on-surface",
          )}
        >
          All
        </button>
        {(lists ?? []).map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setListId(l.id)}
            className={cn(
              "focus-visible:ring-primary font-ui rounded-control text-control h-[28px] max-w-28 truncate border px-[8px] outline-none focus-visible:ring-2 focus-visible:ring-inset",
              listId === l.id
                ? "border-primary bg-primary-container text-on-primary-container focus-visible:ring-on-primary-container!"
                : "border-outline-variant text-on-surface-variant hover:text-on-surface",
            )}
          >
            {l.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void handleNewList()}
          aria-label="New list"
          title="New list"
          className="text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high rounded-control focus-visible:ring-primary flex h-[28px] w-[28px] items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
          <ListPlus size={16} />
        </button>
        {listId !== null && (
          <button
            type="button"
            onClick={() => void handleRenameList()}
            aria-label="Rename this list"
            title="Rename this list"
            className="text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high rounded-control focus-visible:ring-primary ml-auto flex h-[28px] w-[28px] items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            <Edit2 size={16} />
          </button>
        )}
        {listId !== null && (
          <button
            type="button"
            onClick={() => void handleDeleteList()}
            aria-label="Delete this list"
            title="Delete this list (tasks are kept)"
            className="text-on-surface-variant hover:text-error hover:bg-surface-container-high rounded-control focus-visible:ring-primary flex h-[28px] w-[28px] items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <div className="border-outline-variant flex h-8 shrink-0 items-center border-b">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              tab,
              "text-on-surface-variant",
              filter === f && "border-primary text-on-surface border-b-2 font-semibold",
            )}
          >
            {f}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1 pr-1.5">
          {overdueCount > 0 && (
            <span
              className="rounded-small border-error text-error font-ui text-tiny border px-1"
              title={`${overdueCount} overdue`}
            >
              {overdueCount} late
            </span>
          )}
          <Select
            value={sort}
            onValueChange={(next) => setSort(next as SortMode)}
            aria-label="Sort order"
            options={SORT_MODES.map((mode) => ({ value: mode, label: SORT_LABELS[mode] }))}
            className="bg-surface-container-lowest text-label w-auto gap-1 px-1 py-0.5"
          />
        </div>
      </div>

      <div className="border-outline-variant bg-surface-container-low flex min-h-7 shrink-0 flex-wrap items-center gap-1.5 border-b px-1.5 py-1">
        <Toggle
          pressed={selectMode}
          onPressedChange={() => {
            setSelectMode((on) => !on);
            setSelected(new Set());
          }}
          className={({ pressed }) =>
            cn(
              "focus-visible:ring-primary font-ui rounded-control text-label border px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-inset",
              pressed
                ? "border-primary bg-primary-container text-on-primary-container focus-visible:ring-on-primary-container!"
                : "border-outline-variant text-on-surface-variant hover:text-on-surface",
            )
          }
        >
          {selectMode ? "Done selecting" : "Select"}
        </Toggle>
        {selectMode ? (
          <>
            <span className="font-ui text-on-surface-variant text-label">{selected.size} selected</span>
            <button
              type="button"
              onClick={handleBulkComplete}
              disabled={selected.size === 0}
              className="rounded-control border-outline-variant text-on-surface font-ui focus-visible:ring-primary text-label flex items-center gap-1 border px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50"
            >
              <CheckCheck size={11} />
              Complete
            </button>
            <button
              type="button"
              onClick={() => void handleBulkMove()}
              disabled={selected.size === 0}
              className="rounded-control border-outline-variant text-on-surface font-ui focus-visible:ring-primary text-label flex items-center gap-1 border px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50"
            >
              <FolderInput size={11} />
              Move
            </button>
            <button
              type="button"
              onClick={() => void handleBulkDelete()}
              disabled={selected.size === 0}
              className="rounded-control border-outline-variant text-error font-ui focus-visible:ring-primary text-label flex items-center gap-1 border px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50"
            >
              <Trash2 size={11} />
              Delete
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void handleClearCompleted()}
            disabled={knowsCompletedCount && completedCount === 0}
            className="rounded-control border-outline-variant text-on-surface-variant hover:text-on-surface font-ui focus-visible:ring-primary text-label border px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50"
          >
            Clear completed{knowsCompletedCount && completedCount > 0 ? ` (${completedCount})` : ""}
          </button>
        )}
        {!reorderable && (
          <span
            className="font-ui text-on-surface-variant text-tiny ml-auto"
            title="Switch to My order to drag tasks around"
          >
            drag needs “{SORT_LABELS.manual}”
          </span>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {isPending ? (
          <div className="font-ui text-on-surface-variant text-control flex h-20 items-center justify-center">
            Loading…
          </div>
        ) : visible.length === 0 ? (
          <div className="font-ui text-on-surface-variant text-control flex h-20 items-center justify-center">
            {EMPTY_MESSAGES[filter]}
          </div>
        ) : (
          visible.map((todo, i) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              index={i}
              total={visible.length}
              now={now}
              onDragEnd={reorderable ? handleDragEnd : null}
              onPatch={(id, patch) => updateTodo.mutate({ id, patch })}
              onDelete={(id) => deleteTodo.mutate(id)}
              lists={lists ?? []}
              selection={selectMode ? { selected: selected.has(todo.id), onToggle: toggleSelected } : null}
            />
          ))
        )}
      </ScrollArea>

      <div className="border-outline-variant bg-surface-container-low shrink-0 border-t">
        <div className="flex h-9 items-center gap-1 px-2">
          <input
            ref={addInputRef}
            autoFocus
            className="font-content text-on-surface placeholder:text-on-surface-variant focus-visible:ring-primary text-body min-w-0 flex-1 bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-inset"
            placeholder={
              listId === null ? "Add a task…" : `Add to ${lists?.find((l) => l.id === listId)?.name ?? "list"}…`
            }
            value={addText}
            onChange={(e) => setAddText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
              if (e.key === "Escape") {
                setAddText("");
                setAddDue("");
                setAddDueOpen(false);
              }
            }}
          />
          <Toggle
            pressed={addDueOpen}
            onPressedChange={setAddDueOpen}
            aria-label="Set a due date for new tasks"
            title="Set a due date for new tasks"
            className={cn(
              "focus-visible:ring-primary shrink-0 p-0.5 focus-visible:ring-2 focus-visible:ring-inset",
              addDue ? "text-primary" : "text-on-surface-variant",
            )}
          >
            <CalendarClock size={13} />
          </Toggle>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!addText.trim()}
            aria-label="Add task"
            className="text-on-surface-variant hover:text-on-surface focus-visible:ring-primary shrink-0 p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-40"
          >
            <Plus size={14} />
          </button>
        </div>
        {addDueOpen && (
          <div className="border-outline-variant flex items-center gap-1.5 border-t px-2 py-1.5">
            <span className="font-ui text-on-surface-variant text-tiny tracking-wider uppercase">Due</span>
            <input
              type="date"
              value={addDue}
              aria-label="Due date for new tasks"
              onChange={(e) => setAddDue(e.target.value)}
              className="rounded-control border-outline-variant bg-surface-container-lowest font-content text-on-surface focus-visible:ring-primary text-control border px-1.5 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
            />
            {addDue && (
              <button
                type="button"
                onClick={() => setAddDue("")}
                aria-label="Clear the due date"
                className="text-on-surface-variant hover:text-error focus-visible:ring-primary p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="border-outline-variant bg-surface-container-low text-on-surface-variant text-tiny flex h-5 shrink-0 items-center gap-1 border-t px-2">
        Due reminders appear while the desktop is open. This window can be closed.
      </div>

      {confirmDialog}
      {promptDialog}
    </div>
  );
}
