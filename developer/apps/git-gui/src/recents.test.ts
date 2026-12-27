import { describe, expect, it } from "vitest";
import { MAX_RECENT_REPOS, forgotten, readRepos, remembered } from "./recents";

const repo = (path: string) => ({ root: "home", path });

describe("Git GUI's recent repositories", () => {
  it("reads the list the OS wrote, and none from a file that is not one", () => {
    expect(readRepos('{"repos":[{"root":"home","path":"a"},{"root":1}]}')).toEqual([repo("a")]);
    expect(readRepos("not json")).toEqual([]);
    expect(readRepos('{"repos":"a"}')).toEqual([]);
  });

  it("reads a repository's top beside the folder, and passes over one that isn't words", () => {
    const written = '{"repos":[{"root":"home","path":"a/b","top":"a"},{"root":"home","path":"c","top":""}]}';
    expect(readRepos(written)).toEqual([
      { root: "home", path: "a/b", top: "a" },
      { root: "home", path: "c", top: "" },
    ]);
    expect(readRepos('{"repos":[{"root":"home","path":"a","top":1}]}')).toEqual([repo("a")]);
  });

  it("keeps the top beside a folder inside the repository only", () => {
    expect(remembered([], { ...repo("a/b"), top: "a" })).toEqual([{ root: "home", path: "a/b", top: "a" }]);
    expect(remembered([], { ...repo("a"), top: "" })).toEqual([{ root: "home", path: "a", top: "" }]);
    expect(JSON.stringify(remembered([], { ...repo("a"), top: "a" }))).toBe('[{"root":"home","path":"a"}]');
    expect(JSON.stringify(remembered([], { ...repo("a"), top: undefined }))).toBe('[{"root":"home","path":"a"}]');
    expect(remembered([{ ...repo("a/b"), top: "a" }], repo("a/b"))).toEqual([repo("a/b")]);
    expect(forgotten([{ ...repo("a/b"), top: "a" }], repo("a/b"))).toEqual([]);
  });

  it("puts an opened repository first, once, and keeps the list short", () => {
    const many = Array.from({ length: MAX_RECENT_REPOS }, (_, i) => repo(`r${i}`));
    const next = remembered(many, repo("r5"));
    expect(next[0]).toEqual(repo("r5"));
    expect(next.filter((r) => r.path === "r5")).toHaveLength(1);
    expect(remembered(many, repo("new"))).toHaveLength(MAX_RECENT_REPOS);
    expect(forgotten(many, repo("r0")).some((r) => r.path === "r0")).toBe(false);
  });
});
