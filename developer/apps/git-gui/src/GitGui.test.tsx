// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cleanupRendered,
  clickButton,
  clickButtonByLabel,
  createFakeSystem,
  renderWithSystem,
  settle,
  type FakeSystem,
} from "@imbatranim-office/shared/testing";
import { fencedSystem } from "../../../shared/src/testing/fencedSystem";
import { GitGui } from "./GitGui";
import { recentsStore } from "./recents";

type Params = { path: string; name?: string };

const HUNK = "diff --git a/sub/f b/sub/f\n--- a/sub/f\n+++ b/sub/f\n@@ -1 +1 @@\n-old\n+new\n";

function repository(fake: FakeSystem, { folders, top }: { folders: string[]; top?: string }) {
  const calls: string[] = [];
  const there = new Set(folders);
  const branches = ["main", "bare"];
  let current = "main";
  const status = () => ({
    ...(top === undefined ? {} : { top }),
    entries: [{ index: "M", worktree: "M", path: "sub/f", staged: true }],
  });
  const answer = async (call: string, params: Params) => {
    calls.push(`${call} ${params.path}`);
    if (!there.has(params.path)) {
      throw Object.assign(new Error("Request failed with status code 404"), {
        response: { status: 404, data: { message: "Repository directory not found" } },
      });
    }
    if (call === "POST /git/switch") {
      current = params.name ?? "";
      if (current === "bare") there.delete("proj/sub");
    }
    const answers: Record<string, unknown> = {
      "GET /git/status": status(),
      "GET /git/log": {
        commits: [{ hash: "abc1234", authorName: "Ana", authorEmail: "ana@example.com", date: "", subject: "First" }],
      },
      "GET /git/branches": {
        branches: branches.map((name) => ({ name, current: name === current })),
        current,
        detached: false,
        dirty: true,
      },
      "GET /git/stash": { stashes: [{ index: 0, label: "before lunch" }] },
      "GET /git/diff": { diff: HUNK },
      "GET /git/show": { content: "old\n", exists: true },
      "GET /git/last-message": { message: "First" },
    };
    return { data: answers[call] ?? status(), status: 200, headers: {} };
  };
  fake.system.http.get = ((url: string, config: { params: Params }) => answer(`GET ${url}`, config.params)) as never;
  fake.system.http.post = ((url: string, body: Params) => answer(`POST ${url}`, body)) as never;
  return calls;
}

async function open(path: string, repo: { folders: string[]; top?: string }) {
  const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: path } });
  const calls = repository(fake, repo);
  const { container } = renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
  await settle();
  return { fake, calls, container };
}

async function press(label: string) {
  clickButton(label);
  await settle();
}

async function pressLabelled(label: string) {
  clickButtonByLabel(label);
  await settle();
}

const dialog = () => document.querySelector('[role="dialog"], [role="alertdialog"]') as HTMLElement;

async function confirmDialog(label: string) {
  const button = [...dialog().querySelectorAll("button")].find((b) => b.textContent?.trim() === label);
  if (!button || button.disabled) throw new Error(`"${label}" can't be pressed in the dialog`);
  act(() => button.click());
  await settle();
}

function type(field: HTMLInputElement | HTMLTextAreaElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set?.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function openRecent(path: string) {
  const button = [...document.querySelectorAll("button")].find((b) => b.textContent === `${path}home`);
  if (!button) throw new Error(`"${path}" isn't in the list`);
  act(() => button.click());
  await settle();
}

async function selectFile(nth = 0) {
  const rows = [...document.querySelectorAll("li button")].filter((b) => b.textContent?.includes("sub/f"));
  act(() => (rows[nth] as HTMLElement).click());
  await settle();
}

async function chooseBranch(branch: string) {
  act(() => (document.querySelector('[role="combobox"]') as HTMLElement).click());
  await settle();
  const option = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent === branch) as HTMLElement;
  act(() => {
    option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    option.click();
  });
  await settle();
}

async function switchTo(branch: string) {
  await chooseBranch(branch);
  await confirmDialog("Switch");
}

beforeEach(() => recentsStore.reset());
afterEach(cleanupRendered);

describe("a folder inside a repository", () => {
  it("compares the file that is listed", async () => {
    const { fake } = await open("proj/sub", { folders: ["proj", "proj/sub"], top: "proj" });
    await selectFile();
    await press("Compare with HEAD");
    expect(fake.openedApps).toEqual([
      {
        appId: "diff",
        payload: { leftText: "old\n", leftLabel: "sub/f @ HEAD", rightRoot: "home", rightPath: "proj/sub/f" },
      },
    ]);
  });

  it("asks at the repository's top once a status has named it, whatever the button", async () => {
    const { calls } = await open("proj/sub", { folders: ["proj", "proj/sub"], top: "proj" });
    expect(calls).toEqual([
      "GET /git/status proj/sub",
      "GET /git/log proj/sub",
      "GET /git/branches proj/sub",
      "GET /git/stash proj/sub",
    ]);
    calls.length = 0;

    await selectFile(1);
    await press("Compare with HEAD");
    await press("Stage hunk");
    await pressLabelled("Refresh");
    const boxes = () => document.querySelectorAll<HTMLElement>('[aria-label="Select sub/f"]');
    act(() => boxes()[0].click());
    await press("Unstage (1)");
    act(() => boxes()[1].click());
    await press("Stage (1)");
    act(() => boxes()[1].click());
    await press("Discard (1)");
    await confirmDialog("Discard");
    await pressLabelled("New branch");
    type(dialog().querySelector("input") as HTMLInputElement, "topic");
    await confirmDialog("Create");
    await press("Stash");
    type(dialog().querySelector("input") as HTMLInputElement, "for later");
    await confirmDialog("Stash");
    await press("Pop (1)");
    type(document.querySelector('[aria-label="Commit message"]') as HTMLTextAreaElement, "Second");
    await press("Commit (1)");
    await press("Amend");
    await confirmDialog("Amend");
    await switchTo("bare");

    expect([...new Set(calls)].sort()).toEqual([
      "GET /git/branches proj",
      "GET /git/diff proj",
      "GET /git/last-message proj",
      "GET /git/log proj",
      "GET /git/show proj",
      "GET /git/stash proj",
      "GET /git/status proj",
      "POST /git/amend proj",
      "POST /git/apply proj",
      "POST /git/branch proj",
      "POST /git/commit proj",
      "POST /git/discard proj",
      "POST /git/stage proj",
      "POST /git/stash proj",
      "POST /git/stash/pop proj",
      "POST /git/switch proj",
      "POST /git/unstage proj",
    ]);
  });

  it("stays open on a branch that doesn't have the folder, under the name it was opened with", async () => {
    const { fake, container } = await open("proj/sub", { folders: ["proj", "proj/sub"], top: "proj" });
    await switchTo("bare");
    expect(fake.notifications).toEqual([{ level: "success", title: "On bare", body: undefined }]);
    expect(container.textContent).not.toContain("not found");
    expect(container.textContent).toContain("proj/sub");
    expect(container.textContent).toContain("Changes (1)");
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain("bare");
    expect(fake.recents).toEqual(["home:proj/sub"]);
    expect(JSON.parse(fake.appData.get("state:recents.json") ?? "null")).toEqual({
      repos: [{ root: "home", path: "proj/sub", top: "proj" }],
    });
  });

  it("opens from the recent repositories on a branch that doesn't have the folder, and stays first there", async () => {
    const { fake, container } = await open("proj/sub", { folders: ["other", "proj", "proj/sub"], top: "proj" });
    await switchTo("bare");
    await pressLabelled("Close repository");
    await openRecent("proj/sub");
    expect(container.textContent).not.toContain("not found");
    expect(container.textContent).toContain("proj/sub");
    expect(container.textContent).toContain("Changes (1)");
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain("bare");
    expect(fake.recents).toContain("home:proj/sub");
    expect(JSON.parse(fake.appData.get("state:recents.json") ?? "null")).toEqual({
      repos: [{ root: "home", path: "proj/sub", top: "proj" }],
    });
  });

  it("loads the open diff once on a refresh that names the same top", async () => {
    const { calls } = await open("proj/sub", { folders: ["proj", "proj/sub"], top: "proj" });
    await selectFile();
    calls.length = 0;
    await pressLabelled("Refresh");
    expect(calls.filter((call) => call.startsWith("GET /git/diff"))).toEqual(["GET /git/diff proj"]);
  });

  it("keeps the opened folder with a system that names no top", async () => {
    const { fake, calls } = await open("proj", { folders: ["proj"] });
    calls.length = 0;
    await selectFile();
    await press("Compare with HEAD");
    expect(fake.openedApps.map((o) => (o.payload as { rightPath: string }).rightPath)).toEqual(["proj/sub/f"]);
    expect(new Set(calls.map((call) => call.split(" ")[2]))).toEqual(new Set(["proj"]));
  });

  it("doesn't take the top of a repository that was left before it answered", async () => {
    const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "first/sub" } });
    const calls = repository(fake, { folders: ["second"] });
    const answer = fake.system.http.get;
    let answerFirst = (_data: unknown) => {};
    const held = new Promise((resolve) => (answerFirst = resolve));
    fake.system.http.get = (async (url: string, config: { params: Params }) => {
      if (config.params.path !== "first/sub") return answer(url, config);
      const { data } = await answer(url, { params: { ...config.params, path: "second" } });
      return url === "/git/status" ? held : { data, status: 200, headers: {} };
    }) as never;
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
    act(() => fake.deliverIntent({ root: "home", openPath: "second" }));
    await settle();
    answerFirst({ data: { top: "first", entries: [] }, status: 200, headers: {} });
    await settle();
    calls.length = 0;
    await pressLabelled("Refresh");
    expect(calls).toEqual([
      "GET /git/status second",
      "GET /git/log second",
      "GET /git/branches second",
      "GET /git/stash second",
    ]);
  });
});

const DIFF_OF = (name: string) =>
  `diff --git a/${name}.txt b/${name}.txt\n--- a/${name}.txt\n+++ b/${name}.txt\n@@ -1 +1 @@\n-old\n+${name} line\n`;

type Answer = { data: unknown } | { status: number; message: string };

function namedRepositories(fake: FakeSystem) {
  const calls: string[] = [];
  const held = new Map<string, ((answer?: Answer) => void)[]>();
  const usual = (call: string, name: string): unknown =>
    ({
      "GET /git/status": { entries: [{ index: "M", worktree: "M", path: `${name}.txt`, staged: true }] },
      "GET /git/log": {
        commits: [{ hash: "abc1234", authorName: "Ana", authorEmail: "", date: "", subject: `${name} commit` }],
      },
      "GET /git/branches": {
        branches: [
          { name: `${name}-main`, current: true },
          { name: `${name}-other`, current: false },
        ],
        current: `${name}-main`,
        detached: false,
        dirty: true,
      },
      "GET /git/stash": { stashes: Array.from({ length: name.length }, (_, index) => ({ index, label: name })) },
      "GET /git/diff": { diff: DIFF_OF(name) },
      "GET /git/last-message": { message: `${name} commit` },
    })[call] ?? {};
  const request = async (call: string, name: string) => {
    calls.push(`${call} ${name}`);
    const waiting = held.get(`${call} ${name}`);
    const given = waiting && (await new Promise<Answer | undefined>((resolve) => waiting.push(resolve)));
    if (given && "status" in given) {
      const { status, message } = given;
      throw Object.assign(new Error(message), { response: { status, data: { message } } });
    }
    return { data: given?.data ?? usual(call, name), status: 200, headers: {} };
  };
  fake.system.http.get = ((url: string, config: { params: Params }) =>
    request(`GET ${url}`, config.params.path)) as never;
  fake.system.http.post = ((url: string, body: Params) => request(`POST ${url}`, body.path)) as never;
  return {
    calls,
    hold: (call: string) => void held.set(call, []),
    answer: async (call: string, answer?: Answer, nth = 0) => {
      const [resolve] = held.get(call)?.splice(nth, 1) ?? [];
      if (!resolve) throw new Error(`"${call}" isn't waiting for an answer`);
      resolve(answer);
      await settle();
    },
  };
}

describe("a stash", () => {
  let sent: string[];

  beforeEach(async () => {
    sent = [];
    const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "proj" } });
    repository(fake, { folders: ["proj"], top: "proj" });
    const { post } = fake.system.http;
    fake.system.http.post = ((url: string, body: Params) => {
      if (url === "/git/stash") sent.push(JSON.stringify(body));
      return post(url, body);
    }) as never;
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
    await press("Stash");
  });

  const label = () => dialog().querySelector("input") as HTMLInputElement;
  const key = async (name: string) => {
    act(() => void label().dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })));
    await settle();
  };
  const close = async () => {
    act(() => (dialog().querySelector('[aria-label="Close"]') as HTMLElement).click());
    await settle();
  };

  it.each([
    ["the button", "", () => confirmDialog("Stash")],
    ["Enter", "", () => key("Enter")],
    ["the button, with spaces typed", "   ", () => confirmDialog("Stash")],
    ["Enter, with spaces typed", "   ", () => key("Enter")],
  ])("is made without a label by %s", async (_how, text, confirm) => {
    if (text) type(label(), text);
    await confirm();
    expect(sent).toEqual(['{"root":"home","path":"proj"}']);
    expect(dialog()).toBeNull();
  });

  it.each([
    ["the button", () => confirmDialog("Stash")],
    ["Enter", () => key("Enter")],
  ])("has the label that was typed, by %s", async (_how, confirm) => {
    type(label(), " for later ");
    await confirm();
    expect(sent).toEqual(['{"root":"home","path":"proj","message":"for later"}']);
  });

  it.each([
    ["Cancel", () => confirmDialog("Cancel")],
    ["Esc", () => key("Escape")],
    ["the X", close],
  ])("isn't made by %s, and the next one starts with an empty label", async (_how, leave) => {
    type(label(), "for later");
    await leave();
    expect(sent).toEqual([]);
    expect(dialog()).toBeNull();
    await press("Stash");
    expect(label().value).toBe("");
  });

  it("isn't left by a press beside the dialog, which would lose the label", async () => {
    type(label(), "for later");
    act(() => {
      for (const name of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        document.body.dispatchEvent(new MouseEvent(name, { bubbles: true, cancelable: true }));
      }
    });
    await settle();
    expect(label().value).toBe("for later");
  });
});

describe("a repository that was left", () => {
  let fake: FakeSystem;
  let git: ReturnType<typeof namedRepositories>;

  const openNow = async (path: string) => {
    act(() => fake.deliverIntent({ root: "home", openPath: path }));
    await settle();
  };
  const start = async (...holds: string[]) => {
    fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "first" } });
    git = namedRepositories(fake);
    holds.forEach(git.hold);
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
  };
  const page = () => document.body.textContent ?? "";
  const messageBox = () => document.querySelector('[aria-label="Commit message"]') as HTMLTextAreaElement;
  const isPressable = (label: string) =>
    !(document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).disabled;
  const pickFile = async (name: string, nth = 0) => {
    const rows = [...document.querySelectorAll("li button")].filter((b) => b.textContent?.includes(`${name}.txt`));
    act(() => (rows[nth] as HTMLElement).click());
    await settle();
  };
  const expectOnlySecond = () => {
    expect(page()).toContain("second.txt");
    expect(page()).toContain("second commit");
    expect(page()).toContain("second-main");
    expect(page()).toContain("Pop (6)");
    expect(page()).not.toContain("first");
    expect(page()).not.toContain("went wrong");
  };

  it.each([
    ["with its lists", undefined],
    ["as not found", { status: 404, message: "went wrong" }],
    ["with a failure", { status: 500, message: "went wrong" }],
  ])("leaves the open one's lists alone when it answers late %s", async (_how, late) => {
    await start("GET /git/status first");
    await openNow("second");
    await press("History");
    expectOnlySecond();
    await git.answer("GET /git/status first", late);
    expectOnlySecond();
    expect(fake.recents.includes("home:first")).toBe(late === undefined);
  });

  it("doesn't switch the open one's buttons on while that one still loads", async () => {
    await start("GET /git/status first", "GET /git/status second");
    await openNow("second");
    await git.answer("GET /git/status first");
    expect(isPressable("New branch")).toBe(false);
    await git.answer("GET /git/status second");
    expect(isPressable("New branch")).toBe(true);
  });

  it("doesn't come back when it was closed and answers late", async () => {
    await start("GET /git/status first");
    await pressLabelled("Close repository");
    await git.answer("GET /git/status first", { status: 500, message: "went wrong" });
    expect(page()).toContain("Open a repository to see its status");
    expect(page()).not.toContain("went wrong");
  });

  it("ends its commit without touching the open one's message, tab and lists, and says so", async () => {
    await start("POST /git/commit first");
    type(messageBox(), "words for the first");
    await press("Commit (1)");
    await openNow("second");
    type(messageBox(), "words for the other");
    await pickFile("second");
    git.calls.length = 0;
    await git.answer("POST /git/commit first");
    expect(messageBox().value).toBe("words for the other");
    expect(page()).toContain("Compare with HEAD");
    expect(git.calls).toEqual([]);
    expect(fake.notifications.map((n) => n.title)).toEqual(["Committed"]);
    expect(isPressable("New branch")).toBe(true);
  });

  it("tells of an action that failed late in the notification only", async () => {
    await start("POST /git/commit first", "GET /git/status second");
    type(messageBox(), "words");
    await press("Commit (1)");
    await openNow("second");
    await git.answer("POST /git/commit first", { status: 500, message: "went wrong" });
    expect(fake.notifications).toEqual([{ level: "error", title: "Commit failed", body: "went wrong" }]);
    expect(page()).not.toContain("went wrong");
    expect(isPressable("New branch")).toBe(false);
  });

  it("asks nothing about its last commit when that comes late", async () => {
    await start("GET /git/last-message first");
    await press("Amend");
    await openNow("second");
    await git.answer("GET /git/last-message first");
    expect(dialog()).toBeNull();
    expect(fake.notifications).toEqual([]);
  });

  it("does what was confirmed after it was left, and leaves the open one's buttons and message alone", async () => {
    await start("POST /git/amend first");
    await press("Amend");
    await openNow("second");
    type(messageBox(), "words for the other");
    await confirmDialog("Amend");
    expect(isPressable("New branch")).toBe(true);
    await pickFile("second");
    await git.answer("POST /git/amend first");
    expect(messageBox().value).toBe("words for the other");
    expect(page()).toContain("second line");
    expect(fake.notifications.map((n) => n.title)).toEqual(["Commit amended"]);
  });

  it.each([
    ["POST /git/switch first", () => switchTo("first-other")],
    [
      "POST /git/stash first",
      async () => {
        await press("Stash");
        type(dialog().querySelector("input") as HTMLInputElement, "for later");
        await confirmDialog("Stash");
      },
    ],
  ])("keeps the open one's file and diff when %s ends late", async (call, act_) => {
    await start(call);
    await act_();
    await openNow("second");
    await pickFile("second");
    await git.answer(call);
    expect(page()).toContain("second line");
    expect(page()).toContain("Compare with HEAD");
  });

  it("asks for no diff any more when its refresh ends late", async () => {
    await start();
    await pickFile("first");
    git.hold("GET /git/status first");
    await pressLabelled("Refresh");
    await openNow("second");
    git.calls.length = 0;
    await git.answer("GET /git/status first");
    expect(git.calls).toEqual([]);
  });

  it("doesn't put its diff in the place of the open one's, after a hunk or a refresh", async () => {
    await start("POST /git/apply first");
    await pickFile("first", 1);
    await press("Stage hunk");
    git.hold("GET /git/diff first");
    await openNow("second");
    await pickFile("second");
    git.calls.length = 0;
    await git.answer("POST /git/apply first");
    expect(git.calls).toEqual([]);

    await openNow("first");
    await pickFile("first", 1);
    await git.answer("GET /git/diff first");
    await press("Stage hunk");
    await git.answer("POST /git/apply first");
    await openNow("second");
    await pickFile("second");
    await git.answer("GET /git/diff first");
    expect(page()).toContain("second line");

    for (const late of [undefined, { status: 500, message: "went wrong" }]) {
      await openNow("first");
      await pickFile("first");
      await git.answer("GET /git/diff first");
      await pressLabelled("Refresh");
      await openNow("second");
      await pickFile("second");
      await git.answer("GET /git/diff first", late);
      expect(page()).toContain("second line");
      expect(page()).not.toContain("went wrong");
    }
  });
});

describe("the branch list of the repository before", () => {
  const start = async (dirty: boolean) => {
    const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "first" } });
    const git = namedRepositories(fake);
    git.hold("GET /git/branches first");
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
    const branches = [
      { name: "first-main", current: true },
      { name: "shared", current: false },
    ];
    await git.answer("GET /git/branches first", {
      data: { branches, current: "first-main", detached: false, dirty },
    });
    git.hold("GET /git/status second");
    const openSecond = async () => {
      act(() => fake.deliverIntent({ root: "home", openPath: "second" }));
      await settle();
    };
    const switches = () => git.calls.filter((call) => call.startsWith("POST /git/switch"));
    return { fake, git, openSecond, switches };
  };

  it.each([
    ["clean", false],
    ["with uncommitted changes", true],
  ])("switches nothing while the second one loads (%s), and its own list switches after that", async (_how, dirty) => {
    const { git, openSecond, switches } = await start(dirty);
    await openSecond();
    await chooseBranch("shared");
    expect(dialog()).toBeNull();
    expect(switches()).toEqual([]);

    await git.answer("GET /git/status second");
    await switchTo("second-other");
    expect(switches()).toEqual(["POST /git/switch second"]);
  });

  it.each([
    ["is clean", false],
    ["has uncommitted changes", true],
  ])("switches nothing when it is replaced while it is open, by one of a repository that %s", async (_how, dirty) => {
    const { git, openSecond, switches } = await start(false);
    act(() => (document.querySelector('[role="combobox"]') as HTMLElement).click());
    await settle();
    git.hold("GET /git/branches second");
    await openSecond();
    await git.answer("GET /git/status second");
    await git.answer("GET /git/branches second", {
      data: {
        branches: [{ name: "second-main", current: true }],
        current: "second-main",
        detached: false,
        dirty,
      },
    });
    expect(document.body.textContent).toContain("second-main");
    expect(dialog()).toBeNull();
    expect(switches()).toEqual([]);
  });

  it.each([
    ["still loads", false],
    ["has loaded", true],
  ])("switches nothing when the question is answered while the second one %s", async (_how, loaded) => {
    const { fake, git, openSecond, switches } = await start(true);
    await chooseBranch("shared");
    await openSecond();
    if (loaded) await git.answer("GET /git/status second");
    await confirmDialog("Switch");
    expect(switches()).toEqual([]);
    expect(fake.notifications).toEqual([]);
  });
});

describe("a diff that comes after another file was picked", () => {
  const STATUS = "GET /git/status first";
  const DIFF = "GET /git/diff first";
  const files = {
    data: { entries: ["one", "two"].map((n) => ({ index: "M", worktree: "M", path: `${n}.txt`, staged: true })) },
  };
  const diffOf = (name: string) => ({ data: { diff: DIFF_OF(name) } });
  const page = () => document.body.textContent ?? "";
  const pick = async (name: string, side: "staged" | "unstaged") => {
    const rows = [...document.querySelectorAll("li button")].filter((b) => b.textContent?.includes(`${name}.txt`));
    act(() => (rows[side === "staged" ? 0 : 1] as HTMLElement).click());
    await settle();
  };
  const start = async () => {
    const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "first" } });
    const git = namedRepositories(fake);
    [STATUS, DIFF].forEach(git.hold);
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
    await git.answer(STATUS, files);
    await pick("one", "unstaged");
    await git.answer(DIFF, diffOf("first"));
    expect(page()).toContain("first line");
    return git;
  };

  describe.each([
    ["another file", "two", "unstaged"],
    ["the other side of the file", "one", "staged"],
  ] as const)("%s", (_what, name, side) => {
    it.each([
      ["the diff", diffOf("late")],
      ["a failure", { status: 500, message: "went wrong" }],
    ])("keeps the picked one's when a refresh brings %s", async (_which, late) => {
      const git = await start();
      await pressLabelled("Refresh");
      await git.answer(STATUS, files);
      await pick(name, side);
      await git.answer(DIFF, diffOf("picked"), 1);
      await git.answer(DIFF, late);
      expect(page()).toContain("picked line");
      expect(page()).not.toContain("late line");
      expect(page()).not.toContain("went wrong");
    });

    it("keeps the picked one's when a hunk was staged", async () => {
      const git = await start();
      await press("Stage hunk");
      await pick(name, side);
      await git.answer(DIFF, diffOf("picked"), 1);
      await git.answer(DIFF, diffOf("late"));
      expect(page()).toContain("picked line");
      expect(page()).not.toContain("late line");
    });
  });

  it("still shows the new one of a file that stayed picked", async () => {
    const git = await start();
    await pressLabelled("Refresh");
    await git.answer(STATUS, files);
    await pick("one", "unstaged");
    await git.answer(DIFF, diffOf("picked"), 1);
    await git.answer(DIFF, diffOf("refreshed"));
    expect(page()).toContain("refreshed line");
    await press("Stage hunk");
    await git.answer(DIFF, diffOf("staged"));
    expect(page()).toContain("staged line");
  });
});

describe("a recent folder of a repository whose top is known", () => {
  const FOLDER = { root: "home", path: "proj/sub" };
  const OTHER = { root: "home", path: "other" };
  const GONE = { status: 404, message: "no such folder" };
  const FAILED = { status: 500, message: "went wrong" };
  const REFUSED = { status: 403, message: "not given" };
  let fake: FakeSystem;
  let git: ReturnType<typeof namedRepositories>;

  const start = async (repos: object[], ...holds: string[]) => {
    fake = createFakeSystem({ appId: "git-gui", appData: { "state:recents.json": JSON.stringify({ repos }) } });
    fake.recents.push("home:other", "home:proj/sub");
    git = namedRepositories(fake);
    holds.map((name) => `GET /git/status ${name}`).forEach(git.hold);
    renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
  };
  const page = () => document.body.textContent ?? "";
  const answer = (name: string, given?: Answer) => git.answer(`GET /git/status ${name}`, given);
  const asked = () => git.calls.filter((call) => call.startsWith("GET /git/status")).map((call) => call.split(" ")[2]);
  const list = () => (JSON.parse(fake.appData.get("state:recents.json") ?? "null") as { repos: unknown }).repos;
  const isPressable = (label: string) =>
    !(document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement).disabled;
  const named = (top: string) => ({ data: { top, entries: [] } });

  it("is asked for at the top when it isn't there, without a word until the top answers", async () => {
    await start([OTHER, { ...FOLDER, top: "proj" }], "proj/sub", "proj");
    await openRecent("proj/sub");
    expect(asked()).toEqual(["proj/sub"]);
    await answer("proj/sub", GONE);
    expect(asked()).toEqual(["proj/sub", "proj"]);
    expect(page()).not.toContain("no such folder");
    expect(isPressable("New branch")).toBe(false);
    expect(list()).toEqual([OTHER, { ...FOLDER, top: "proj" }]);

    await answer("proj", named("proj"));
    expect(page()).toContain("proj/sub");
    expect(page()).toContain("proj-main");
    expect(page()).not.toContain("no such folder");
    expect(isPressable("New branch")).toBe(true);
    expect(list()).toEqual([{ ...FOLDER, top: "proj" }, OTHER]);
    git.calls.length = 0;
    git.hold("GET /git/status proj");
    await pressLabelled("Refresh");
    expect(asked()).toEqual(["proj"]);
  });

  it("can have the root itself as its top", async () => {
    await start([{ ...FOLDER, top: "" }], "proj/sub", "");
    await openRecent("proj/sub");
    await answer("proj/sub", GONE);
    await answer("", named(""));
    expect(page()).not.toContain("no such folder");
    expect(list()).toEqual([{ ...FOLDER, top: "" }]);
  });

  it.each([
    ["goes when the top isn't there either", { ...GONE, message: "no such top" }, false],
    ["stays when the top is refused", REFUSED, true],
    ["stays when the question at the top fails", FAILED, true],
  ])("%s, with the first answer's message", async (_what, given, stays) => {
    await start([OTHER, { ...FOLDER, top: "proj" }], "proj/sub", "proj");
    await openRecent("proj/sub");
    await answer("proj/sub", GONE);
    await answer("proj", given);
    expect(page()).toContain("no such folder");
    expect(page()).not.toContain(given.message);
    expect(isPressable("New branch")).toBe(true);
    expect(list()).toEqual(stays ? [OTHER, { ...FOLDER, top: "proj" }] : [OTHER]);
    expect(fake.recents).toEqual(stays ? ["home:other", "home:proj/sub"] : ["home:other"]);
  });

  it.each([
    ["goes when the folder is refused", REFUSED, false],
    ["stays when the question for the folder fails", FAILED, true],
  ])("%s, and the top isn't asked", async (_what, given, stays) => {
    await start([OTHER, { ...FOLDER, top: "proj" }], "proj/sub");
    await openRecent("proj/sub");
    await answer("proj/sub", given);
    expect(asked()).toEqual(["proj/sub"]);
    expect(page()).toContain(given.message);
    expect(list()).toEqual(stays ? [OTHER, { ...FOLDER, top: "proj" }] : [OTHER]);
  });

  it("loses its top when it has become a repository of its own", async () => {
    await start([{ ...FOLDER, top: "proj" }], "proj/sub");
    await openRecent("proj/sub");
    await answer("proj/sub", named("proj/sub"));
    expect(asked()).toEqual(["proj/sub"]);
    expect(list()).toEqual([FOLDER]);
  });

  it("without a known top goes as before, and gets one when it opens", async () => {
    await start([FOLDER, OTHER], "proj/sub", "other");
    const before = fake.appData.get("state:recents.json");
    expect(page()).toContain("proj/sub");
    expect(before).toBe('{"repos":[{"root":"home","path":"proj/sub"},{"root":"home","path":"other"}]}');
    await openRecent("other");
    await answer("other", named("the/top"));
    expect(list()).toEqual([{ ...OTHER, top: "the/top" }, FOLDER]);
    await pressLabelled("Close repository");
    await openRecent("proj/sub");
    await answer("proj/sub", GONE);
    expect(asked()).toEqual(["other", "proj/sub"]);
    expect(page()).toContain("no such folder");
    expect(list()).toEqual([{ ...OTHER, top: "the/top" }]);
  });

  it.each([
    ["with its lists", named("proj"), [{ ...FOLDER, top: "proj" }, OTHER]],
    ["as not found", GONE, [OTHER]],
    ["with a failure", FAILED, [OTHER, { ...FOLDER, top: "proj" }]],
  ])("leaves another repository alone that was opened before the top answered %s", async (_how, given, after) => {
    await start([OTHER, { ...FOLDER, top: "proj" }], "proj/sub", "proj", "second");
    await openRecent("proj/sub");
    await answer("proj/sub", GONE);
    act(() => fake.deliverIntent({ root: "home", openPath: "second" }));
    await settle();
    await answer("proj", given);
    expect(isPressable("New branch")).toBe(false);
    expect(list()).toEqual(after);
    await answer("second");
    expect(page()).toContain("second.txt");
    expect(page()).toContain("second-main");
    expect(page()).not.toContain("proj");
    expect(page()).not.toContain(GONE.message);
    expect(isPressable("New branch")).toBe(true);
  });

  it("doesn't take the turn of another repository that was opened before the folder answered", async () => {
    await start([{ ...FOLDER, top: "proj" }], "proj/sub", "proj", "second");
    await openRecent("proj/sub");
    act(() => fake.deliverIntent({ root: "home", openPath: "second" }));
    await settle();
    await answer("proj/sub", GONE);
    await answer("second");
    expect(page()).toContain("second.txt");
    expect(isPressable("New branch")).toBe(true);
    await answer("proj", GONE);
    expect(page()).toContain("second.txt");
    expect(page()).not.toContain(GONE.message);
  });
});

describe("two loads of one repository", () => {
  it("show the later one's answer when they are answered in the wrong order", async () => {
    const fake = createFakeSystem({ appId: "git-gui", intent: { root: "home", openPath: "first" } });
    const git = namedRepositories(fake);
    git.hold("GET /git/status first");
    const { container } = renderWithSystem(<GitGui windowId="window-1" />, fencedSystem(fake.system, "git-gui"));
    await settle();
    for (const openPath of ["second", "first"]) {
      act(() => fake.deliverIntent({ root: "home", openPath }));
      await settle();
    }
    const status = (path: string) => ({ data: { entries: [{ index: "M", worktree: " ", path, staged: true }] } });
    await git.answer("GET /git/status first", status("newer.txt"), 1);
    expect(container.textContent).toContain("newer.txt");
    await git.answer("GET /git/status first", status("older.txt"));
    expect(container.textContent).toContain("newer.txt");
    expect(container.textContent).not.toContain("older.txt");
  });
});
