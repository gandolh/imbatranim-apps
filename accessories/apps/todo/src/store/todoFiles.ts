import type { SystemData } from "@imbatranim/ui";
import type { DataStoreFiles, Loaded } from "../../../../../packages/shared/src/dataStore";
import type { FiledTodo, Todo, TodoList } from "../types";

export type TodoState = { todos: FiledTodo[]; lists: TodoList[]; deleted?: TodoList[] };

type StoredTodo = Omit<Todo, "listId"> & { listId?: number | null };
type ListFile = { id: number; name: string; position: number; deleted?: true; todos: StoredTodo[] };
type UnfiledFile = { todos: StoredTodo[] };

export const UNFILED = "unfiled.json";
export const LISTS_DIR = "lists";
const LIST_FILE = /^([1-9][0-9]{0,15})\.json$/;

export const listPath = (id: number) => `${LISTS_DIR}/${id}.json`;

const byPosition = (a: { position: number; id: number }, b: { position: number; id: number }) =>
  a.position - b.position || a.id - b.id;

function stored(todo: FiledTodo): StoredTodo {
  return {
    id: todo.id,
    text: todo.text,
    completed: todo.completed,
    position: todo.position,
    dueAt: todo.dueAt,
    priority: todo.priority,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
    ...(todo.listId === todo.file ? {} : { listId: todo.listId }),
  };
}

function parse(content: string, path: string): unknown {
  try {
    return JSON.parse(content);
  } catch (err) {
    throw new Error(`${path} is not valid JSON: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
}

const text = (doc: unknown) => `${JSON.stringify(doc, null, 2)}\n`;

function readTodos(raw: unknown, file: number | null, path: string): FiledTodo[] {
  const todos = (raw as { todos?: unknown } | null)?.todos;
  if (!Array.isArray(todos)) throw new Error(`${path} has no list of tasks`);
  return todos.map((t: Partial<StoredTodo>) => {
    if (typeof t?.id !== "number" || typeof t.text !== "string") {
      throw new Error(`${path} holds a task with no id or text`);
    }
    return {
      id: t.id,
      text: t.text,
      completed: t.completed === true,
      position: typeof t.position === "number" ? t.position : 0,
      dueAt: typeof t.dueAt === "number" ? t.dueAt : null,
      priority: t.priority === true,
      listId: typeof t.listId === "number" || t.listId === null ? t.listId : file,
      createdAt: typeof t.createdAt === "string" ? t.createdAt : "",
      updatedAt: typeof t.updatedAt === "string" ? t.updatedAt : "",
      file,
    };
  });
}

export function oneEach(todos: FiledTodo[]): FiledTodo[] {
  const out = new Map<number, FiledTodo>();
  let fresh = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  for (const todo of todos) {
    const held = out.get(todo.id);
    if (!held) out.set(todo.id, todo);
    else if (held.text === todo.text && held.createdAt === todo.createdAt) {
      if (todo.updatedAt > held.updatedAt) out.set(todo.id, todo);
    } else {
      const id = fresh++;
      out.set(id, { ...todo, id });
    }
  }
  return [...out.values()];
}

export const todoFiles: DataStoreFiles<TodoState> = {
  async load(data: SystemData): Promise<Loaded<TodoState>> {
    const contents = new Map<string, string>();
    const versions = new Map<string, string | null>();
    const lists: TodoList[] = [];
    const deleted: TodoList[] = [];
    const todos: FiledTodo[] = [];

    const entries = await data.list(LISTS_DIR);
    const listFiles = entries.filter((e) => e.type === "file" && LIST_FILE.test(e.name));
    const reads = await Promise.all(
      listFiles.map(async (e) => ({
        path: `${LISTS_DIR}/${e.name}`,
        file: await data.read(`${LISTS_DIR}/${e.name}`),
      })),
    );
    for (const { path, file } of reads) {
      if (!file) continue;
      const doc = parse(file.content, path) as Partial<ListFile>;
      const id = Number(LIST_FILE.exec(path.slice(LISTS_DIR.length + 1))?.[1]);
      (doc.deleted === true ? deleted : lists).push({
        id,
        name: typeof doc.name === "string" ? doc.name : `List ${id}`,
        position: typeof doc.position === "number" ? doc.position : 0,
      });
      todos.push(...readTodos(doc, id, path));
      contents.set(path, file.content);
      versions.set(path, file.version);
    }

    const unfiled = await data.read(UNFILED);
    if (unfiled) {
      todos.push(...readTodos(parse(unfiled.content, UNFILED), null, UNFILED));
      contents.set(UNFILED, unfiled.content);
      versions.set(UNFILED, unfiled.version);
    } else {
      contents.set(UNFILED, text({ todos: [] }));
      versions.set(UNFILED, null);
    }

    const unique = oneEach(todos);
    const read = new Set(todos);
    return {
      state: {
        todos: unique.sort(byPosition),
        lists: lists.sort(byPosition),
        ...(deleted.length > 0 ? { deleted } : {}),
      },
      contents,
      versions,
      repaired: unique.length < todos.length || unique.some((t) => !read.has(t)),
    };
  },

  serialize(state: TodoState): Map<string, string> {
    const out = new Map<string, string>();
    const sorted = [...state.todos].sort(byPosition);
    const inFile = (file: number | null) => sorted.filter((t) => t.file === file).map(stored);
    for (const { id, name, position } of [...state.lists].sort(byPosition)) {
      const doc: ListFile = { id, name, position, todos: inFile(id) };
      out.set(listPath(id), text(doc));
    }
    for (const { id, name, position } of state.deleted ?? []) {
      const todos = inFile(id);
      const doc: ListFile = { id, name, position, deleted: true, todos };
      if (todos.length > 0) out.set(listPath(id), text(doc));
    }
    const unfiled: UnfiledFile = { todos: inFile(null) };
    out.set(UNFILED, text(unfiled));
    return out;
  },

  keep: new Set([UNFILED]),
};
