// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cleanupRendered,
  clickButton,
  createFakeSystem,
  renderWithSystem,
  settle,
} from "@imbatranim-office/shared/testing";
import type { SystemData } from "@imbatranim/ui";
import { fencedSystem } from "../../../shared/src/testing/fencedSystem";
import { App, Background } from "./App";
import { todoStore } from "./queries/todosQueries";

const UNFILED = {
  todos: [
    {
      id: 1,
      text: "Walk the dog",
      completed: false,
      position: 1,
      dueAt: null,
      priority: false,
      createdAt: "2026-11-01 08:00:00",
      updatedAt: "2026-11-01 08:00:00",
    },
  ],
};

beforeEach(() => todoStore.reset());
afterEach(cleanupRendered);

const host = { appId: "todo", assetBase: "/", server: null };

function typeWords(container: HTMLElement, text: string): HTMLInputElement {
  const input = container.querySelector('input[placeholder^="Add "]') as HTMLInputElement;
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setValue?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}

function typeTask(container: HTMLElement, text: string): void {
  const input = typeWords(container, text);
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
}

describe("Todo as a kit app", () => {
  it("shows the tasks from its files, with only the capabilities its descriptor grants", async () => {
    const fake = createFakeSystem({
      appId: "todo",
      appData: { "data:unfiled.json": JSON.stringify(UNFILED) },
    });
    const { container } = renderWithSystem(<App windowId="window-1" host={host} />, fencedSystem(fake.system, "todo"));
    await settle();
    expect(container.textContent).toContain("Walk the dog");
    expect(fake.notifications).toEqual([]);
  });

  it("writes a new task into its files", async () => {
    const fake = createFakeSystem({ appId: "todo" });
    const { container } = renderWithSystem(<App windowId="window-1" host={host} />, fencedSystem(fake.system, "todo"));
    await settle();
    typeTask(container, "Buy milk");
    await settle();
    const saved = JSON.parse(fake.appData.get("data:unfiled.json") as string);
    expect(saved.todos.map((t: { text: string }) => t.text)).toEqual(["Buy milk"]);
  });

  it("adds a task once when another window's saves make it save again", async () => {
    const [task] = UNFILED.todos;
    const work = { id: 1, name: "Work", position: 1, todos: [{ ...task, updatedAt: "2026-11-01 08:00:01" }] };
    const fake = createFakeSystem({
      appId: "todo",
      appData: { "data:unfiled.json": JSON.stringify(UNFILED), "data:lists/1.json": JSON.stringify(work) },
    });
    const data = fake.system.data as SystemData;
    let tidied = false;
    const write: SystemData["write"] = async (path, content, opts) => {
      if (path === "unfiled.json" && !tidied) {
        tidied = fake.appData.get("data:lists/1.json")?.includes("Buy milk") === true;
        await data.write(path, JSON.stringify(tidied ? { todos: [] } : UNFILED));
      }
      return data.write(path, content, opts);
    };
    const system = { ...fake.system, data: { ...data, write } };
    const { container } = renderWithSystem(<App windowId="window-1" host={host} />, fencedSystem(system, "todo"));
    await settle();
    const list = [...container.querySelectorAll("button")].find((b) => b.textContent === "Work");
    act(() => list?.click());
    typeTask(container, "Buy milk");
    await settle();
    await settle();
    expect(tidied).toBe(true);
    const saved = JSON.parse(fake.appData.get("data:lists/1.json") as string);
    expect(saved.todos.map((t: { text: string }) => t.text)).toEqual(["Walk the dog", "Buy milk"]);
  });

  it.each([
    ["puts the words back in the line when the task can't be added", "", "Buy milk"],
    ["leaves a line with new words in it alone", "Call Ana", "Call Ana"],
  ])("%s", async (_, typedSince, kept) => {
    const fake = createFakeSystem({ appId: "todo" });
    const data = fake.system.data as SystemData;
    let refuse = () => {};
    const held = new Promise<void>((resolve) => (refuse = resolve));
    const write: SystemData["write"] = async () => {
      await held;
      throw new Error("no connection");
    };
    const system = { ...fake.system, data: { ...data, write } };
    const { container } = renderWithSystem(<App windowId="window-1" host={host} />, fencedSystem(system, "todo"));
    await settle();
    typeTask(container, "Buy milk");
    const input = container.querySelector('input[placeholder^="Add "]') as HTMLInputElement;
    expect(input.value).toBe("");
    if (typedSince) typeWords(container, typedSince);
    refuse();
    await settle();
    expect(input.value).toBe(kept);
    expect(fake.notifications).toHaveLength(1);
  });

  it("reads the tasks from its background service, with no window open", async () => {
    const dueAt = Date.now() - 1000;
    const fake = createFakeSystem({
      appId: "todo",
      windowId: null,
      appData: {
        "data:unfiled.json": JSON.stringify({ todos: [{ ...UNFILED.todos[0], dueAt }] }),
      },
    });
    renderWithSystem(<Background host={host} />, fencedSystem(fake.system, "todo"));
    await settle();
    await settle();
    expect(todoStore.get()?.todos).toHaveLength(1);
  });
});

describe("renaming the open list", () => {
  const work = { id: 1, name: "Work", position: 1, todos: UNFILED.todos };

  async function openWork(refuseWrites = false) {
    const fake = createFakeSystem({ appId: "todo", appData: { "data:lists/1.json": JSON.stringify(work) } });
    const data = fake.system.data as SystemData;
    const written: string[] = [];
    const write: SystemData["write"] = async (path, content, opts) => {
      if (refuseWrites) throw new Error("no connection");
      written.push(path);
      return data.write(path, content, opts);
    };
    const system = { ...fake.system, data: { ...data, write } };
    const { container } = renderWithSystem(<App windowId="window-1" host={host} />, fencedSystem(system, "todo"));
    await settle();
    clickButton("Work");
    written.length = 0;
    return { fake, container, written };
  }

  async function renameTo(name: string): Promise<void> {
    act(() => (document.querySelector('[aria-label="Rename this list"]') as HTMLButtonElement).click());
    const input = document.querySelector('[role="dialog"] input') as HTMLInputElement;
    expect(input.value).toBe("Work");
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setValue?.call(input, name);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    clickButton("Rename");
    await settle();
  }

  const buttons = () => [...document.querySelectorAll("button")].map((b) => b.textContent);
  const addLine = (container: HTMLElement) => container.querySelector('input[placeholder^="Add "]') as HTMLInputElement;

  it("gives the row, the add line and a task's choice of lists the new name, writing only the list's file", async () => {
    const { fake, container, written } = await openWork();
    await renameTo("Office");
    expect(buttons()).toContain("Office");
    expect(buttons()).not.toContain("Work");
    expect(addLine(container).placeholder).toBe("Add to Office…");
    act(() => (document.querySelector('[aria-label="Move Walk the dog to a list"]') as HTMLButtonElement).click());
    expect(buttons().filter((text) => text === "Office")).toHaveLength(2);
    expect(written).toEqual(["lists/1.json"]);
    const saved = JSON.parse(fake.appData.get("data:lists/1.json") as string);
    expect(saved).toMatchObject({ id: 1, name: "Office", position: 1 });
    expect(saved.todos.map((t: { text: string }) => t.text)).toEqual(["Walk the dog"]);
  });

  it("writes nothing for the same name", async () => {
    const { written } = await openWork();
    await renameTo("Work");
    expect(written).toEqual([]);
  });

  it("puts the old name back and says so once when the list can't be saved", async () => {
    const { fake, container } = await openWork(true);
    await renameTo("Office");
    await settle();
    expect(buttons()).toContain("Work");
    expect(buttons()).not.toContain("Office");
    expect(addLine(container).placeholder).toBe("Add to Work…");
    expect(fake.notifications.map((n) => n.title)).toEqual(["Could not rename that list"]);
  });
});
