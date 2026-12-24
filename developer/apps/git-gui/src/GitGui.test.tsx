// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cleanupRendered,
  clickButton,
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
  act(() => (document.querySelector(`[aria-label="${label}"]`) as HTMLElement).click());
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

async function selectFile(nth = 0) {
  const rows = [...document.querySelectorAll("li button")].filter((b) => b.textContent?.includes("sub/f"));
  act(() => (rows[nth] as HTMLElement).click());
  await settle();
}

async function switchTo(branch: string) {
  act(() => (document.querySelector('[role="combobox"]') as HTMLElement).click());
  await settle();
  const option = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent === branch) as HTMLElement;
  act(() => {
    option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    option.click();
  });
  await settle();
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
      repos: [{ root: "home", path: "proj/sub" }],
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
