import { describe, expect, it } from "vitest";
import { filePath, gitPath } from "./repoPath";

const opened = (path: string, top?: string) => ({ root: "home", path, ...(top === undefined ? {} : { top }) });

describe("a listed file's path under the root", () => {
  it.each([
    { says: "the root itself is the repository", path: "proj/sub", top: "", listed: "proj/sub/f", file: "proj/sub/f" },
    { says: "the top is one folder down", path: "proj/sub", top: "proj", listed: "sub/f", file: "proj/sub/f" },
    { says: "the top is two folders down", path: "a/proj/sub", top: "a/proj", listed: "sub/f", file: "a/proj/sub/f" },
    { says: "the top is the opened folder", path: "proj", top: "proj", listed: "sub/f", file: "proj/sub/f" },
    { says: "the system gives no top", path: "proj", top: undefined, listed: "sub/f", file: "proj/sub/f" },
    { says: "no top, and the root is open", path: "", top: undefined, listed: "sub/f", file: "sub/f" },
  ])("$says", ({ path, top, listed, file }) => {
    expect(filePath(opened(path, top), listed)).toBe(file);
  });
});

describe("the folder a git call names", () => {
  it("is the repository's top, also when that is the root, and the opened folder until the top is known", () => {
    expect(gitPath(opened("proj/sub", "proj"))).toBe("proj");
    expect(gitPath(opened("proj/sub", ""))).toBe("");
    expect(gitPath(opened("proj/sub"))).toBe("proj/sub");
  });
});
