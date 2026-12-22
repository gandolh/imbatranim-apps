// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixture } from "./testing/fixtures";
import {
  cleanupRendered,
  clickButton,
  createFakeSystem,
  fakeHost,
  renderWithSystem,
  settle,
  type FakeSystem,
} from "@imbatranim-office/shared/testing";
import { App } from "./App";
import { Deck } from "./engine/deck";

class NoResize {
  observe() {}
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoResize);
});

afterEach(() => {
  cleanupRendered();
  vi.unstubAllGlobals();
});

const opened = { root: "home", openPath: "decks/anim.pptx" };

function press(label: string) {
  const el =
    document.querySelector<HTMLElement>(`[aria-label="${label}"]`) ??
    [...document.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.trim() === label);
  if (!el) throw new Error(`no "${label}" control`);
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

async function open(
  files: Record<string, Uint8Array | string> = { "home:decks/anim.pptx": fixture("anim.pptx") },
  intent: unknown = opened,
) {
  const fake = createFakeSystem({ appId: "office-slides", files, intent: intent ?? undefined });
  const view = renderWithSystem(<App windowId="window-1" host={fakeHost({ appId: "office-slides" })} />, fake.system);
  await settle();
  await settle();
  const panel = document.querySelector<HTMLElement>('[aria-label="Show format panel"]');
  if (panel) press("Show format panel");
  return { fake, view };
}

describe("Slides", () => {
  it("opens the presentation the window was opened with and draws it", async () => {
    const { fake, view } = await open();
    expect(fake.fsCalls).toEqual(["readWithVersion home:decks/anim.pptx"]);
    expect(view.container.textContent).toContain("Slide 1 of 6");
    expect(view.container.querySelectorAll("[role=listbox] [role=option]")).toHaveLength(6);
    expect(view.container.querySelector("[role=application]")?.textContent).toContain("Animated slide 1");
    expect(fake.titles[fake.titles.length - 1]).toBe("anim.pptx");
  });

  it("refuses a .ppt by its name, without reading it", async () => {
    const { fake, view } = await open(
      { "home:old/WithLinks.ppt": "OLE" },
      { root: "home", openPath: "old/WithLinks.ppt" },
    );
    expect(fake.fsCalls).toEqual([]);
    expect(view.container.textContent).toContain(
      "PowerPoint 97-2003 (.ppt) is not supported. Slides reads .pptx files.",
    );
    expect(fake.notifications[0]).toMatchObject({
      level: "warning",
      title: "Cannot open this file",
    });
  });

  it("refuses a .pptx that is not a presentation package", async () => {
    const { view } = await open({ "home:decks/fake.pptx": "just text" }, { root: "home", openPath: "decks/fake.pptx" });
    expect(view.container.textContent).toContain("This file is not a readable .pptx package.");
  });

  it("marks an edit dirty, saves over the file it read (sending its version) and is clean again", async () => {
    const { fake } = await open();
    press("Duplicate slide");
    await settle();
    expect(fake.titles[fake.titles.length - 1]).toBe("anim.pptx •");
    clickButton("Save");
    await settle();
    expect(fake.fsCalls).toContain("upload home:decks/anim.pptx");
    expect(fake.titles[fake.titles.length - 1]).toBe("anim.pptx");
    const saved = Deck.open(fake.files.get("home:decks/anim.pptx")!);
    expect(saved.slides()).toHaveLength(7);
  });

  it("asks before overwriting a file that changed on disk since it was read", async () => {
    const { fake } = await open();
    await fake.system.fs.upload("home", "decks/anim.pptx", fixture("anim.pptx"), "anim.pptx");
    press("Duplicate slide");
    clickButton("Save");
    await settle();
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toMatch(/changed/i);
    clickButton("Cancel");
    await settle();
    expect(fake.titles[fake.titles.length - 1]).toBe("anim.pptx •");
  });

  it("guards closing while there are unsaved changes", async () => {
    const { fake } = await open();
    expect(await fake.closeGuard()!()).toBe(true);
    press("Delete slide");
    await settle();
    let answer = false as boolean | Promise<boolean>;
    act(() => {
      answer = fake.closeGuard()!();
    });
    await settle();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("anim.pptx");
    clickButton("Don't Save");
    await settle();
    expect(await answer).toBe(true);
  });

  it("undoes and redoes a slide operation", async () => {
    const { view } = await open();
    press("Delete slide");
    await settle();
    expect(view.container.textContent).toContain("Slide 1 of 5");
    press("Undo delete slide");
    await settle();
    expect(view.container.textContent).toContain("Slide 1 of 6");
  });

  it("opens Save as in the folder of the open presentation, and saves where it is told", async () => {
    const { fake } = await open();
    fake.answerSave(() => ({ root: "home", path: "decks/copy.pptx" }));
    clickButton("Save as…");
    await settle();
    expect(fake.dialogs.at(-1)).toEqual({
      kind: "save",
      options: {
        title: "Save presentation as",
        suggestedName: "anim.pptx",
        extensions: expect.any(Array),
        startIn: { root: "home", path: "decks" },
      },
    });
    expect(fake.fsCalls).toContain("upload home:decks/copy.pptx");
  });

  it("opens Save as for a new presentation without a start folder", async () => {
    const { fake } = await open({}, null);
    clickButton("New presentation");
    await settle();
    clickButton("Save as…");
    await settle();
    expect(fake.dialogs.at(-1)?.kind).toBe("save");
    expect(fake.dialogs.at(-1)?.options.startIn).toBeUndefined();
  });

  describe("which file is open, and which one a save writes", () => {
    const A = "home:decks/anim.pptx";
    const B = "home:decks/copy.pptx";
    const title = (fake: FakeSystem) => fake.titles.at(-1);
    const slidesIn = (fake: FakeSystem, key: string) => Deck.open(fake.files.get(key)!).slides().length;
    const question = () => document.querySelector('[role="dialog"], [role="alertdialog"]')?.textContent ?? null;

    function edit(label: "Delete slide" | "Duplicate slide") {
      if (document.querySelector('[aria-label="Show format panel"]')) press("Show format panel");
      press(label);
    }

    async function pick(fake: FakeSystem, path: string, label = "Open") {
      fake.answerOpen(() => ({ root: "home", path }));
      press(label);
      await settle();
      await settle();
    }

    async function saveAs(fake: FakeSystem, path: string) {
      fake.answerSave(() => ({ root: "home", path }));
      press("Save as…");
      await settle();
    }

    async function ctrlS() {
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true }));
      });
      await settle();
    }

    async function startNew() {
      press("New presentation");
      await settle();
      if (question() !== null) clickButton("Discard");
      await settle();
    }

    function holdUploads(fake: FakeSystem) {
      const upload = fake.system.fs.upload;
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      fake.system.fs.upload = async (...args) => {
        await held;
        return upload(...args);
      };
      return async () => {
        release();
        await settle();
        await settle();
      };
    }

    it("opens the first file again after Save as, from the disk, and saves it without asking", async () => {
      const { fake, view } = await open();
      edit("Duplicate slide");
      await saveAs(fake, "decks/copy.pptx");
      expect(title(fake)).toBe("copy.pptx");

      await pick(fake, "decks/anim.pptx");
      expect(title(fake)).toBe("anim.pptx");
      expect(view.container.textContent).toContain("Slide 1 of 6");

      edit("Delete slide");
      await ctrlS();
      expect(question()).toBeNull();
      expect(title(fake)).toBe("anim.pptx");
      expect([slidesIn(fake, A), slidesIn(fake, B)]).toEqual([5, 7]);
    });

    it("opens the first file again after New, without the edits that were discarded", async () => {
      const { fake, view } = await open();
      edit("Delete slide");
      await startNew();
      await saveAs(fake, "decks/new.pptx");
      expect(title(fake)).toBe("new.pptx");

      await pick(fake, "decks/anim.pptx");
      expect(title(fake)).toBe("anim.pptx");
      expect(view.container.textContent).toContain("Slide 1 of 6");

      edit("Duplicate slide");
      await ctrlS();
      expect(question()).toBeNull();
      expect([slidesIn(fake, A), slidesIn(fake, "home:decks/new.pptx")]).toEqual([7, 1]);
    });

    it("keeps unsaved work in this window and opens the picked file in another, the same file too", async () => {
      const { fake, view } = await open();
      edit("Delete slide");
      await pick(fake, "decks/other.pptx");
      await pick(fake, "decks/anim.pptx");
      expect(fake.openedApps).toEqual([
        { appId: "office-slides", payload: { root: "home", openPath: "decks/other.pptx" } },
        { appId: "office-slides", payload: { root: "home", openPath: "decks/anim.pptx" } },
      ]);
      expect(title(fake)).toBe("anim.pptx •");
      expect(view.container.textContent).toContain("Slide 1 of 5");
    });

    it("doesn't show the last deck under the first file's name when that file can't be read", async () => {
      const { fake, view } = await open({ [A]: fixture("anim.pptx"), "home:decks/broken.pptx": "just text" });
      edit("Duplicate slide");
      await saveAs(fake, "decks/copy.pptx");
      await pick(fake, "decks/broken.pptx");
      fake.files.delete(A);
      await pick(fake, "decks/anim.pptx", "Open a .pptx instead");
      expect(view.container.querySelector("[role=application]")).toBeNull();
      await ctrlS();
      expect(fake.files.has(A)).toBe(false);
    });

    it("keeps the first file's name when it is opened again before Save as has finished", async () => {
      const { fake, view } = await open();
      const finishUpload = holdUploads(fake);
      await saveAs(fake, "decks/copy.pptx");
      await pick(fake, "decks/anim.pptx");
      await finishUpload();
      expect(title(fake)).toBe("anim.pptx");
      expect(view.container.textContent).toContain("Slide 1 of 6");

      edit("Delete slide");
      await ctrlS();
      expect(question()).toBeNull();
      expect([slidesIn(fake, A), slidesIn(fake, B)]).toEqual([5, 6]);
    });

    it("leaves a new presentation untitled when Save as of the one before finishes", async () => {
      const { fake } = await open();
      const finishUpload = holdUploads(fake);
      await saveAs(fake, "decks/copy.pptx");
      await startNew();
      await finishUpload();
      expect(title(fake)).toBe("Untitled.pptx •");
      expect(slidesIn(fake, B)).toBe(6);
    });

    it("keeps a new presentation when the save of the one before asks, and the answer is Reload", async () => {
      const { fake } = await open();
      await fake.system.fs.upload("home", "decks/anim.pptx", fixture("anim.pptx"), "anim.pptx");
      edit("Delete slide");
      const finishUpload = holdUploads(fake);
      await ctrlS();
      await startNew();
      await finishUpload();
      expect(question()).toContain("anim.pptx changed on disk");
      clickButton("Reload from disk");
      await settle();
      expect(title(fake)).toBe("Untitled.pptx •");
    });

    it.each([
      ["a deck saved elsewhere", { [A]: fixture("anim.pptx") }, opened, "copy.pptx", 7],
      ["a new deck saved for the first time", {}, null, "new.pptx", 1],
    ])("reloads %s from the file it was saved to", async (_, files, intent, saved, slides) => {
      const { fake, view } = await open(files, intent);
      if (intent) edit("Duplicate slide");
      else await startNew();
      await saveAs(fake, `decks/${saved}`);
      const onDisk = fake.files.get(`home:decks/${saved}`)!;
      await fake.system.fs.upload("home", `decks/${saved}`, onDisk, saved);
      edit("Duplicate slide");
      await ctrlS();
      clickButton("Reload from disk");
      await settle();
      await settle();
      expect(title(fake)).toBe(saved);
      expect(view.container.textContent).toContain(`Slide 1 of ${slides}`);

      edit("Duplicate slide");
      await ctrlS();
      expect(question()).toBeNull();
      expect(slidesIn(fake, `home:decks/${saved}`)).toBe(slides + 1);
    });

    it("opens a file that is still being saved only once it is written", async () => {
      const { fake } = await open();
      const finishUpload = holdUploads(fake);
      await ctrlS();
      await pick(fake, "decks/anim.pptx");
      await finishUpload();
      edit("Delete slide");
      await ctrlS();
      expect(question()).toBeNull();
      expect(slidesIn(fake, A)).toBe(5);
    });

    it("hands a file with edits on their way to another window only once they are written", async () => {
      const { fake } = await open();
      edit("Delete slide");
      const finishUpload = holdUploads(fake);
      await ctrlS();
      await pick(fake, "decks/anim.pptx");
      expect(fake.openedApps).toEqual([]);
      await finishUpload();
      expect(slidesIn(fake, A)).toBe(5);
      expect(fake.openedApps).toHaveLength(1);
      expect(title(fake)).toBe("anim.pptx");
    });
  });

  it("starts a new presentation from an empty window, untitled and unsaved", async () => {
    const { fake, view } = await open({}, null);
    expect(view.container.textContent).toContain("Nothing open");
    clickButton("New presentation");
    await settle();
    expect(view.container.textContent).toContain("Slide 1 of 1");
    expect(fake.titles[fake.titles.length - 1]).toBe("Untitled.pptx •");
  });

  it("shows and edits the speaker notes of the current slide", async () => {
    const { fake, view } = await open();
    press("Speaker notes");
    await settle();
    const area = view.container.querySelector("textarea")!;
    expect(area.value).toContain("Speaker notes for slide 1");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    act(() => {
      setter.call(area, "New note");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => {
      area.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await settle();
    expect(fake.titles[fake.titles.length - 1]).toBe("anim.pptx •");
  });

  describe("Tab", () => {
    const selected = () => [
      ...new Set([...document.querySelectorAll("[data-handle][data-shape]")].map((h) => h.getAttribute("data-shape"))),
    ];

    function tab(target: Element, shiftKey = false) {
      const e = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
      act(() => {
        target.dispatchEvent(e);
      });
      return e;
    }

    it("cycles the shapes with focus on the slide canvas, and only there", async () => {
      await open();
      const canvas = document.querySelector<HTMLElement>("[data-slide-canvas]")!;
      expect(canvas.tabIndex).toBe(0);
      canvas.focus();
      expect(selected()).toEqual([]);
      expect(tab(canvas).defaultPrevented).toBe(true);
      const first = selected();
      expect(first).toHaveLength(1);
      tab(canvas);
      const second = selected();
      expect(second).toHaveLength(1);
      expect(second).not.toEqual(first);
      tab(canvas, true);
      expect(selected()).toEqual(first);
    });

    it("lets Tab leave the canvas past the last shape, and Shift+Tab before the first", async () => {
      await open();
      const canvas = document.querySelector<HTMLElement>("[data-slide-canvas]")!;
      canvas.focus();
      let forward = 0;
      while (tab(canvas).defaultPrevented) expect(++forward).toBeLessThan(100);
      expect(forward).toBeGreaterThan(0);
      const last = selected();
      expect(last).toHaveLength(1);
      let back = 0;
      while (tab(canvas, true).defaultPrevented) expect(++back).toBeLessThan(100);
      expect(back).toBe(forward - 1);
      expect(selected()).toHaveLength(1);
    });

    it("leaves focus and the selection alone in the format panel", async () => {
      await open();
      const canvas = document.querySelector<HTMLElement>("[data-slide-canvas]")!;
      tab(canvas);
      const kept = selected();
      expect(kept).toHaveLength(1);
      const control = document.querySelector<HTMLElement>('[aria-label="Format"] button, [aria-label="Format"] input')!;
      control.focus();
      expect(tab(control).defaultPrevented).toBe(false);
      expect(tab(control, true).defaultPrevented).toBe(false);
      const field = document.querySelector<HTMLElement>("input, textarea");
      if (field) expect(tab(field).defaultPrevented).toBe(false);
      expect(selected()).toEqual(kept);
    });
  });

  describe("keys by job", () => {
    const selected = () => [
      ...new Set([...document.querySelectorAll("[data-handle][data-shape]")].map((h) => h.getAttribute("data-shape"))),
    ];
    const shapeCount = () =>
      new Set(
        [...document.querySelectorAll("[data-slide-canvas] [data-shape]")].map((n) => n.getAttribute("data-shape")),
      ).size;

    function key(target: Element, k: string) {
      const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
      act(() => {
        target.dispatchEvent(e);
      });
      return e;
    }
    const canvas = () => document.querySelector<HTMLElement>("[data-slide-canvas]")!;
    const slideOf = () => /Slide (\d+) of/.exec(document.body.textContent ?? "")![1];
    function selectOne() {
      canvas().focus();
      key(canvas(), "Tab");
      expect(selected()).toHaveLength(1);
    }
    const toolbarButton = () => document.querySelector<HTMLElement>('[aria-label="Undo"]')!;

    it("deletes the selection only with focus on the slide", async () => {
      await open();
      selectOne();
      const before = shapeCount();
      const button = toolbarButton();
      button.focus();
      expect(key(button, "Delete").defaultPrevented).toBe(false);
      expect(key(button, "Backspace").defaultPrevented).toBe(false);
      const rail = document.querySelector<HTMLElement>("[role=listbox]")!;
      expect(key(rail, "Delete").defaultPrevented).toBe(false);
      expect(shapeCount()).toBe(before);
      expect(key(canvas(), "Delete").defaultPrevented).toBe(true);
      expect(shapeCount()).toBe(before - 1);
    });

    it("nudges the selection only with focus on the slide", async () => {
      await open();
      selectOne();
      const button = toolbarButton();
      expect(key(button, "ArrowRight").defaultPrevented).toBe(false);
      const panel = document.querySelector<HTMLElement>('[aria-label="Format"]')!;
      expect(key(panel, "ArrowLeft").defaultPrevented).toBe(false);
      expect(slideOf()).toBe("1");
      expect(key(canvas(), "ArrowRight").defaultPrevented).toBe(true);
    });

    it("steps slides with PageDown from a toolbar button, but not in a text field", async () => {
      await open();
      const button = toolbarButton();
      button.focus();
      expect(key(button, "PageDown").defaultPrevented).toBe(true);
      expect(slideOf()).toBe("2");
      expect(key(button, "PageUp").defaultPrevented).toBe(true);
      expect(slideOf()).toBe("1");
      expect(key(button, "End").defaultPrevented).toBe(true);
      expect(slideOf()).toBe("6");
      const field = document.createElement("input");
      document.body.append(field);
      field.focus();
      expect(key(field, "PageUp").defaultPrevented).toBe(false);
      expect(slideOf()).toBe("6");
      field.remove();
    });

    it("steps slides with Home and End from a toolbar button while a shape is selected, not on the slide", async () => {
      await open();
      selectOne();
      expect(key(canvas(), "End").defaultPrevented).toBe(false);
      expect(slideOf()).toBe("1");
      const button = toolbarButton();
      button.focus();
      expect(key(button, "End").defaultPrevented).toBe(true);
      expect(slideOf()).toBe("6");
      expect(key(button, "Home").defaultPrevented).toBe(true);
      expect(slideOf()).toBe("1");
    });

    it("leaves the slide keys to a control that takes them itself", async () => {
      await open();
      for (const role of ["tablist", "radiogroup", "slider"]) {
        const control = document.createElement("div");
        control.setAttribute("role", role);
        control.tabIndex = 0;
        document.body.append(control);
        control.focus();
        for (const k of ["PageDown", "PageUp", "Home", "End"]) {
          expect(key(control, k).defaultPrevented, `${k} in a ${role}`).toBe(false);
        }
        expect(slideOf()).toBe("1");
        control.remove();
      }
    });

    it("leaves Space to the focused control", async () => {
      await open();
      const button = toolbarButton();
      button.focus();
      expect(key(button, " ").defaultPrevented).toBe(false);
      expect(key(canvas(), " ").defaultPrevented).toBe(false);
      expect(slideOf()).toBe("1");
    });
  });
});
