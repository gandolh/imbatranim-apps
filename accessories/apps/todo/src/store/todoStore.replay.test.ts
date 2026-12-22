// The paths the model in .claude/skills/verify-data-store found, step by step on the real store. A move wrote two files
// when they were found, so `changeWith` lets the other window act after a change's first write.
import { describe, expect, it } from "vitest";
import { createFakeSystem } from "@imbatranim-office/shared/testing";
import type { SystemData } from "@imbatranim/ui";
import { createDataStore } from "../../../../../packages/shared/src/dataStore";
import { newId } from "../../../../../packages/shared/src/newId";
import { todoFiles, type TodoState } from "./todoFiles";
import * as ops from "./todoOps";
import type { FiledTodo } from "../types";

const at = (second: number) => new Date(Date.UTC(2026, 10, 9, 10, 0, second));
const WORK = 1;

const task = (id: number, text: string, listId: number | null, updatedAt = "2026-11-01 08:00:00"): FiledTodo => ({
  id,
  text,
  completed: false,
  position: id,
  dueAt: null,
  priority: false,
  listId,
  file: listId,
  createdAt: "2026-11-01 08:00:00",
  updatedAt,
});

/** The app's folder with these tasks in it and a list "Work", as the store itself writes them. */
function folder(...todos: FiledTodo[]): SystemData {
  const files = todoFiles.serialize({ todos, lists: [{ id: WORK, name: "Work", position: 1 }] });
  const { system } = createFakeSystem({
    appData: Object.fromEntries([...files].map(([path, content]) => [`data:${path}`, content])),
  });
  return system.data as SystemData;
}

type Op = (state: TodoState) => { next: TodoState; result: unknown };

/** One window of Todo. `onWrite` runs before each write of a change, with its number in that change. */
async function openWindow(data: SystemData) {
  const store = createDataStore(todoFiles);
  let writes = 0;
  let onWrite: ((n: number) => Promise<void>) | undefined;
  const own: SystemData = {
    ...data,
    async write(path, content, opts) {
      await onWrite?.(++writes);
      return data.write(path, content, opts);
    },
  };
  await store.refresh(own);
  return {
    read: () => store.refresh(own),
    change(op: Op, before?: (n: number) => Promise<void>): Promise<unknown> {
      writes = 0;
      onWrite = before;
      return store.change(own, op);
    },
    /** Makes a change, and does `meanwhile` after its first write. */
    async changeWith(op: Op, meanwhile: () => Promise<unknown>): Promise<void> {
      let done = false;
      const once = async () => {
        if (done) return;
        done = true;
        await meanwhile();
      };
      await this.change(op, async (n) => {
        if (n > 1) await once();
      });
      await once();
    },
  };
}

type Window = Awaited<ReturnType<typeof openWindow>>;

/** What both windows show once they have read again. */
async function readAgain(...windows: Window[]): Promise<FiledTodo[]> {
  const [first, ...others] = await Promise.all(windows.map((w) => w.read()));
  for (const other of others) expect(other).toEqual(first);
  return first.todos;
}

const move =
  (id: number, listId: number | null, second = 1): Op =>
  (s) =>
    ops.updateTodo(s, id, { listId }, at(second));
const rename =
  (id: number, text: string, second = 2): Op =>
  (s) =>
    ops.updateTodo(s, id, { text }, at(second));
const tick =
  (id: number, second: number): Op =>
  (s) =>
    ops.updateTodo(s, id, { completed: true }, at(second));
const remove =
  (id: number): Op =>
  (s) =>
    ops.deleteTodo(s, id);
const add = (text: string, listId: number | null, second = 2): Op => {
  const id = newId();
  return (s) => ops.createTodo(s, id, { text, listId }, at(second));
};

const texts = (todos: FiledTodo[]) => todos.map((t) => t.text).sort();
const refused = () => undefined;

describe("a task is renamed in one window while the other moves it", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", null));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    await one.changeWith(move(1, WORK), () => two.change(rename(1, "Call Ana at six")));
    return readAgain(one, two);
  }

  it("keeps the new name", async () => {
    expect(texts(await steps())).toContain("Call Ana at six");
  });

  it("keeps one task, in Work", async () => {
    expect((await steps()).map((t) => [t.text, t.listId])).toEqual([["Call Ana at six", WORK]]);
  });
});

describe("the answer to a move gets lost, and the task is renamed after it", () => {
  it("keeps one task, with the new name, in its new list", async () => {
    const data = folder(task(1, "Call Ana", null));
    let offline = false;
    const one = await openWindow({
      ...data,
      list: (...args) => (offline ? Promise.reject(new Error("Network Error")) : data.list(...args)),
      async write(...args) {
        const answer = await data.write(...args);
        if (offline) throw new Error("Network Error");
        return answer;
      },
    });
    offline = true;
    await expect(one.change(move(1, WORK))).rejects.toThrow("Network Error");
    offline = false;
    await one.change(rename(1, "Call Ana at six"));
    expect((await readAgain(one)).map((t) => [t.text, t.listId])).toEqual([["Call Ana at six", WORK]]);
  });
});

describe("the connection drops in the middle of a move, and the task is renamed after it", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", null));
    let offline = false;
    const reach = <A extends unknown[], R>(call: (...args: A) => Promise<R>) => {
      return (...args: A) => (offline ? Promise.reject<R>(new Error("Network Error")) : call(...args));
    };
    const one = await openWindow({
      read: reach(data.read),
      write: reach(data.write),
      list: reach(data.list),
      remove: reach(data.remove),
    });
    const goesOffline = async (n: number) => {
      offline = n > 1;
    };
    await one.change(move(1, WORK), goesOffline).catch(refused);
    offline = false;
    await one.change(rename(1, "Call Ana at six"));
    return readAgain(one);
  }

  it("keeps the new name", async () => {
    expect(texts(await steps())).toContain("Call Ana at six");
  });

  it("keeps one task", async () => {
    expect(texts(await steps())).toEqual(["Call Ana at six"]);
  });
});

describe("a task gets a new name and a new list in one change, and the tab is closed in the middle of it", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", null));
    const one = await openWindow(data);
    const op: Op = (s) => ops.updateTodo(s, 1, { text: "Call Ana at six", listId: WORK }, at(1));
    await new Promise<void>((closed) => {
      const never = new Promise<void>(refused);
      void one
        .change(op, async (n) => {
          if (n === 1) return;
          closed();
          await never;
        })
        .then(() => closed());
    });
    return readAgain(await openWindow(data));
  }

  it("has saved the new name", async () => {
    expect(texts(await steps())).toContain("Call Ana at six");
  });

  it("keeps one task", async () => {
    expect(texts(await steps())).toEqual(["Call Ana at six"]);
  });
});

describe("a task is ticked in one window while the other moves it", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", null));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    let send = () => {};
    const onItsWay = new Promise<void>((resolve) => (send = resolve));
    const ticked = two.change(tick(1, 1), () => onItsWay);
    await one.changeWith(move(1, WORK, 2), () => {
      send();
      return ticked;
    });
    return readAgain(one, two);
  }

  it("moves the task", async () => {
    expect((await steps()).map((t) => [t.id, t.listId])).toEqual([[1, WORK]]);
  });

  it("leaves it ticked", async () => {
    expect((await steps()).map((t) => t.completed)).toEqual([true]);
  });
});

describe("a task is deleted in one window while the other moves it", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", null), task(2, "Pay the rent", null));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    await one.changeWith(move(1, WORK), () => two.change(remove(1)));
    return readAgain(one, two);
  }

  it("leaves the other task alone", async () => {
    expect(texts(await steps())).toContain("Pay the rent");
  });

  it("stays deleted", async () => {
    expect(texts(await steps())).toEqual(["Pay the rent"]);
  });
});

describe("a window reads in the middle of the other one's move", () => {
  async function steps(then: (two: Window) => Promise<unknown>) {
    const data = folder(task(1, "Call Ana", null));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    await one.changeWith(move(1, WORK), () => two.read());
    await then(two);
    return readAgain(one, two);
  }

  it("shows the task where it was moved to", async () => {
    expect((await steps(async () => undefined)).map((t) => [t.text, t.listId])).toEqual([["Call Ana", WORK]]);
  });

  it("can move the task back", async () => {
    const todos = await steps((two) => two.change(move(1, null, 30)).catch(refused));
    expect(todos.map((t) => [t.text, t.listId])).toEqual([["Call Ana", null]]);
  });

  it("can add a task", async () => {
    const todos = await steps((two) => two.change(add("Pay the rent", WORK, 30)));
    expect(texts(todos)).toEqual(["Call Ana", "Pay the rent"]);
  });
});

describe("a task is moved within a second of its last change, while another is added", () => {
  async function steps() {
    const data = folder(task(1, "Call Ana", WORK, "2026-11-09 10:00:01"));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    await one.changeWith(move(1, null, 1), async () => {
      await two.read();
      await two.change(add("Pay the rent", null, 1));
    });
    return readAgain(one, two);
  }

  it("adds the other task", async () => {
    expect(texts(await steps())).toContain("Pay the rent");
  });

  it("keeps the one that was moved", async () => {
    expect(texts(await steps())).toEqual(["Call Ana", "Pay the rent"]);
  });
});

describe("a window deletes a task that the other one has already deleted", () => {
  async function steps(between: (one: Window) => Promise<unknown>) {
    const data = folder(task(1, "Call Ana", null), task(2, "Pay the rent", null));
    const [one, two] = [await openWindow(data), await openWindow(data)];
    await one.change(remove(2));
    await between(one);
    await two.change(remove(2)).catch(refused);
    return readAgain(one, two);
  }

  it("changes nothing else", async () => {
    expect(texts(await steps(async () => undefined))).toEqual(["Call Ana"]);
  });

  it("leaves alone a task that was added since", async () => {
    expect(texts(await steps((one) => one.change(add("Buy milk", null))))).toEqual(["Buy milk", "Call Ana"]);
  });
});
