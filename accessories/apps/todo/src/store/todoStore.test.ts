import { describe, expect, it } from "vitest";
import { createFakeSystem } from "@imbatranim-office/shared/testing";
import type { SystemData } from "@imbatranim/ui";
import { createDataStore } from "../../../../../packages/shared/src/dataStore";
import { oneEach, todoFiles, type TodoState } from "./todoFiles";
import * as ops from "./todoOps";
import type { FiledTodo } from "../types";

const AT = new Date("2026-11-09T10:00:00Z");

function todo(id: number, listId: number | null, extra: Partial<FiledTodo> = {}): FiledTodo {
  return {
    id,
    text: `task ${id}`,
    completed: false,
    position: id,
    dueAt: null,
    priority: false,
    listId,
    file: listId,
    createdAt: "2026-11-01 08:00:00",
    updatedAt: "2026-11-01 08:00:00",
    ...extra,
  };
}

const state = (todos: FiledTodo[], lists = [{ id: 1, name: "Work", position: 1 }]): TodoState => ({
  todos,
  lists,
});

const row = (id: number, text: string, createdAt: string) => ({
  id,
  text,
  completed: false,
  position: id,
  dueAt: null,
  priority: false,
  createdAt,
  updatedAt: createdAt,
});
const BILL = row(1, "Send the bill", "2026-12-20 09:00:01");
const PLANTS = row(2, "Water the plants", "2026-12-20 09:00:02");
const ANA = row(3, "Call Ana", "2026-12-20 09:00:03");

const listFile = (id: number, name: string, ...todos: object[]) =>
  `${JSON.stringify({ id, name, position: id, todos }, null, 2)}\n`;

const FROM_BEFORE = {
  "data:lists/1.json": listFile(1, "Work", BILL),
  "data:lists/2.json": listFile(2, "Home", PLANTS),
  "data:unfiled.json": `${JSON.stringify({ todos: [ANA] }, null, 2)}\n`,
};

function watched(folder: Record<string, string>) {
  const { system, appData } = createFakeSystem({ appData: folder });
  const own = system.data as SystemData;
  const calls: string[] = [];
  const data: SystemData = {
    ...own,
    write: (path, content, opts) => {
      calls.push(`write ${path}`);
      return own.write(path, content, opts);
    },
    remove: (path, opts) => {
      calls.push(`remove ${path}`);
      return own.remove(path, opts);
    },
  };
  return { data, appData, calls };
}

async function shownAgain(data: SystemData) {
  const { state: read } = await todoFiles.load(data);
  return ops.todosIn(read, { filter: "all", listId: null }).map((t) => [t.text, t.listId]);
}

describe("Todo's files", () => {
  it("reads one file per list and one of unfiled tasks, as the OS moved them", async () => {
    const { system } = createFakeSystem({
      appData: {
        "data:lists/1.json": JSON.stringify({
          id: 1,
          name: "Work",
          position: 1,
          todos: [{ ...todo(2, 1), listId: undefined }],
        }),
        "data:unfiled.json": JSON.stringify({ todos: [todo(1, null)] }),
      },
    });
    const { state: read } = await todoFiles.load(system.data as SystemData);
    expect(read.lists).toEqual([{ id: 1, name: "Work", position: 1 }]);
    expect(read.todos.map((t) => [t.id, t.listId])).toEqual([
      [1, null],
      [2, 1],
    ]);
  });

  it("reads an empty folder as no tasks and no lists", async () => {
    const { system } = createFakeSystem();
    const { state: read } = await todoFiles.load(system.data as SystemData);
    expect(read).toEqual({ todos: [], lists: [] });
  });

  it("moves a task between lists with one write, to the file it is in", async () => {
    const { data, appData, calls } = watched(FROM_BEFORE);
    const store = createDataStore(todoFiles);
    await store.change(data, (s) => ops.updateTodo(s, 1, { listId: 2 }, AT));
    expect(calls).toEqual(["write lists/1.json"]);
    expect(JSON.parse(appData.get("data:lists/1.json") as string).todos).toEqual([
      expect.objectContaining({ id: 1, listId: 2 }),
    ]);
    expect(await shownAgain(data)).toEqual([
      ["Send the bill", 2],
      ["Water the plants", 2],
      ["Call Ana", null],
    ]);

    await store.change(data, (s) => ops.updateTodo(s, 1, { listId: 1 }, AT));
    expect(JSON.parse(appData.get("data:lists/1.json") as string).todos[0]).not.toHaveProperty("listId");
    await store.change(data, (s) => ops.updateTodo(s, 1, { listId: null }, AT));
    expect(calls).toEqual(["write lists/1.json", "write lists/1.json", "write lists/1.json"]);
    expect(await shownAgain(data)).toEqual([
      ["Send the bill", null],
      ["Water the plants", 2],
      ["Call Ana", null],
    ]);
  });

  it("deletes a list with one write, and shows its tasks under no list", async () => {
    const { data, appData, calls } = watched(FROM_BEFORE);
    const store = createDataStore(todoFiles);
    const result = await store.change(data, (s) => ops.deleteList(s, 1));
    expect(result).toEqual({ unfiled: 1 });
    expect(calls).toEqual(["write lists/1.json"]);
    expect(JSON.parse(appData.get("data:lists/1.json") as string)).toMatchObject({ name: "Work", deleted: true });
    expect((await todoFiles.load(data)).state.lists.map((l) => l.name)).toEqual(["Home"]);
    expect(await shownAgain(data)).toEqual([
      ["Send the bill", null],
      ["Water the plants", 2],
      ["Call Ana", null],
    ]);

    await store.change(data, (s) => ops.deleteTodo(s, 1));
    expect(calls).toEqual(["write lists/1.json", "remove lists/1.json"]);
    expect([...appData.keys()]).toEqual(["data:lists/2.json", "data:unfiled.json"]);
  });

  it("removes a list with no tasks in its file, and shows a task moved to it under no list", async () => {
    const { data, calls } = watched({ ...FROM_BEFORE, "data:lists/2.json": listFile(2, "Home") });
    const store = createDataStore(todoFiles);
    await store.change(data, (s) => ops.updateTodo(s, 1, { listId: 2 }, AT));
    expect(await store.change(data, (s) => ops.deleteList(s, 2))).toEqual({ unfiled: 1 });
    expect(calls).toEqual(["write lists/1.json", "remove lists/2.json"]);
    expect(await shownAgain(data)).toEqual([
      ["Send the bill", null],
      ["Call Ana", null],
    ]);
  });

  it("writes a folder from before the two fields back as it was", async () => {
    const { data, appData, calls } = watched(FROM_BEFORE);
    const { state: read } = await todoFiles.load(data);
    expect(read.todos.map((t) => [t.text, t.listId])).toEqual([
      ["Send the bill", 1],
      ["Water the plants", 2],
      ["Call Ana", null],
    ]);
    const files = todoFiles.serialize(read);
    expect(Object.fromEntries([...files].map(([path, content]) => [`data:${path}`, content]))).toEqual(FROM_BEFORE);
    await createDataStore(todoFiles).refresh(data);
    expect(calls).toEqual([]);
    expect(Object.fromEntries(appData)).toEqual(FROM_BEFORE);
  });

  it("shows a task that a stopped move left in two files once, and takes the older copy out", async () => {
    const moved = { ...BILL, updatedAt: "2026-12-20 09:00:08" };
    const { data, appData, calls } = watched({
      ...FROM_BEFORE,
      "data:unfiled.json": `${JSON.stringify({ todos: [moved, ANA] }, null, 2)}\n`,
    });
    await createDataStore(todoFiles).refresh(data);
    expect(calls).toEqual(["write lists/1.json"]);
    expect(appData.get("data:lists/1.json")).toBe(listFile(1, "Work"));
    expect((await todoFiles.load(data)).repaired).toBe(false);
    expect(await shownAgain(data)).toEqual([
      ["Send the bill", null],
      ["Water the plants", 2],
      ["Call Ana", null],
    ]);
  });
});

describe("one id per task", () => {
  it("keeps the newer copy of a task a stopped move left in two files", () => {
    const old = todo(1, null);
    const moved = todo(1, 1, { updatedAt: "2026-11-09 10:00:00" });
    expect(oneEach([old, moved])).toEqual([moved]);
  });

  it("keeps both of two tasks two tabs gave one id, the second renumbered", () => {
    const first = todo(4, null, { text: "from one tab" });
    const second = todo(4, 1, { text: "from another", createdAt: "2026-11-09 10:00:01" });
    expect(oneEach([first, second]).map((t) => [t.id, t.text])).toEqual([
      [4, "from one tab"],
      [5, "from another"],
    ]);
  });
});

describe("reading what a tab can trip over", () => {
  it("writes a renumbered task back as soon as it reads it, so every tab sees one id", async () => {
    const { system, appData } = createFakeSystem({
      appData: {
        "data:lists/1.json": JSON.stringify({
          id: 1,
          name: "Work",
          position: 1,
          todos: [{ ...todo(4, 1, { text: "from another" }), listId: undefined }],
        }),
        "data:unfiled.json": JSON.stringify({ todos: [todo(4, null, { text: "from one tab" })] }),
      },
    });
    const store = createDataStore(todoFiles);
    await store.refresh(system.data as SystemData);
    const onDisk = await todoFiles.load(system.data as SystemData);
    expect(onDisk.repaired).toBe(false);
    expect(onDisk.state.todos.map((t) => t.id).sort()).toEqual([4, 5]);
    expect(JSON.parse(appData.get("data:unfiled.json") as string).todos[0].id).toBe(5);
  });

  it("names the file that is not valid JSON", async () => {
    const { system } = createFakeSystem({ appData: { "data:lists/2.json": "{ broken" } });
    await expect(todoFiles.load(system.data as SystemData)).rejects.toThrow("lists/2.json is not valid JSON");
  });
});

describe("Todo's rules", () => {
  it("puts a new task after every other, in the list it was added to, with the id it was given", () => {
    const { next, result } = ops.createTodo(state([todo(4, null)]), 77, { text: "new", listId: 1 }, AT);
    expect(result).toMatchObject({
      id: 77,
      position: 5,
      listId: 1,
      createdAt: "2026-11-09 10:00:00",
    });
    expect(next.todos).toHaveLength(2);
  });

  it("adds a task once when a save is done again, also when its list has gone since", () => {
    const added = todo(77, null, { text: "new" });
    const before = state([todo(4, null), added], []);
    const { next, result } = ops.createTodo(before, 77, { text: "new", listId: 1 }, AT);
    expect(next).toEqual(before);
    expect(result).toEqual(added);
  });

  it("gives a new list an id that a deleted list didn't have", () => {
    const { next } = ops.deleteList(state([]), 1);
    const { result } = ops.createList(next, "Home");
    expect(result).toMatchObject({ name: "Home", position: 1 });
    expect(result.id).not.toBe(1);
  });

  it("renames a list and leaves its id, its place and its tasks as they were", () => {
    const before = state(
      [todo(4, 1), todo(5, null)],
      [
        { id: 1, name: "Work", position: 1 },
        { id: 2, name: "Home", position: 2 },
      ],
    );
    const { next, result } = ops.renameList(before, 1, "Office");
    expect(result).toEqual({ id: 1, name: "Office", position: 1 });
    expect(next.lists).toEqual([
      { id: 1, name: "Office", position: 1 },
      { id: 2, name: "Home", position: 2 },
    ]);
    expect(next.todos).toEqual([todo(4, 1), todo(5, null)]);
  });

  it("takes a list name of 100 characters, and refuses an empty one and one of 101", () => {
    expect(ops.renameList(state([]), 1, "n".repeat(100)).result.name).toHaveLength(100);
    expect(() => ops.renameList(state([]), 1, "  ")).toThrow("A list needs a name");
    expect(() => ops.renameList(state([]), 1, "n".repeat(101))).toThrow("A list name is at most 100 characters");
  });

  it("refuses to rename a list that is gone", () => {
    expect(() => ops.renameList(state([]), 9, "Office")).toThrow("List 9 not found");
  });

  it("refuses a task for a list that is gone", () => {
    expect(() => ops.createTodo(state([]), 77, { text: "x", listId: 9 })).toThrow("List 9 not found");
  });

  it("reorders a filtered view in the slots it held, leaving hidden rows in place", () => {
    const s = state([todo(1, null), todo(2, null, { completed: true }), todo(3, null)]);
    const { next } = ops.reorderTodos(s, [3, 1]);
    const order = ops.todosIn(next, { filter: "all", listId: null }).map((t) => t.id);
    expect(order).toEqual([3, 2, 1]);
  });

  it("clears completed tasks in one list only", () => {
    const s = state([todo(1, 1, { completed: true }), todo(2, null, { completed: true }), todo(3, 1)]);
    const { next, result } = ops.clearCompleted(s, 1);
    expect(result).toEqual({ deleted: 1 });
    expect(next.todos.map((t) => t.id)).toEqual([2, 3]);
  });

  it("clears a due date with null and leaves it alone when the patch omits it", () => {
    const s = state([todo(1, null, { dueAt: 5 })]);
    expect(ops.updateTodo(s, 1, { text: "renamed" }).result.dueAt).toBe(5);
    expect(ops.updateTodo(s, 1, { dueAt: null }).result.dueAt).toBeNull();
  });
});
