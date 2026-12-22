// A path the model in .claude/skills/verify-data-store found in the shared store, on Bookmarks' own file. The plain
// test does the steps, and the ones that are expected to fail name the rule they break.
import { describe, expect, it } from "vitest";
import { createFakeSystem } from "@imbatranim-office/shared/testing";
import type { SystemData } from "@imbatranim/ui";
import { createDataStore } from "../../../../../packages/shared/src/dataStore";
import type { BookmarkGroup } from "../types";
import { BOOKMARKS_FILE, bookmarkFiles } from "./bookmarkFiles";
import * as ops from "./bookmarkOps";

const folder = (id: number, name: string): BookmarkGroup => ({
  id,
  name,
  icon: null,
  parentId: null,
  position: id,
  links: [{ id, groupId: id, title: `${name} page`, url: `https://example.com/${id}`, icon: null, position: 1 }],
});

/** Two open windows. The second has read the folders and doesn't read again on its own. */
async function twoWindows() {
  const content = bookmarkFiles.serialize([folder(1, "Work"), folder(2, "Trips")]).get(BOOKMARKS_FILE) as string;
  const { system } = createFakeSystem({ appData: { [`data:${BOOKMARKS_FILE}`]: content } });
  const data = system.data as SystemData;
  const [one, two] = [createDataStore(bookmarkFiles), createDataStore(bookmarkFiles)];
  await Promise.all([one.refresh(data), two.refresh(data)]);
  return {
    one: <R>(op: (groups: BookmarkGroup[]) => { next: BookmarkGroup[]; result: R }) => one.change(data, op),
    two: <R>(op: (groups: BookmarkGroup[]) => { next: BookmarkGroup[]; result: R }) => two.change(data, op),
    stored: async () => {
      const [groups, again] = await Promise.all([one.refresh(data), two.refresh(data)]);
      expect(again).toEqual(groups);
      return groups.map((g) => [g.name, ...g.links.map((l) => l.title)]);
    },
  };
}

const refused = () => undefined;

describe("a window deletes what the other one has already deleted", () => {
  it("changes nothing else", async () => {
    const { one, two, stored } = await twoWindows();
    await one((g) => ops.deleteGroup(g, 2));
    await two((g) => ops.deleteGroup(g, 2)).catch(refused);
    expect(await stored()).toEqual([["Work", "Work page"]]);
  });

  it.fails("leaves alone a folder made since (today: it has the same id, and goes with its bookmarks)", async () => {
    const { one, two, stored } = await twoWindows();
    await one((g) => ops.deleteGroup(g, 2));
    const { id } = await one((g) => ops.createGroup(g, { name: "Recipes" }));
    await one((g) => ops.createLink(g, { groupId: id, title: "Bread", url: "https://example.com/bread" }));
    await two((g) => ops.deleteGroup(g, 2)).catch(refused);
    expect(await stored()).toEqual([
      ["Work", "Work page"],
      ["Recipes", "Bread"],
    ]);
  });

  it.fails("leaves alone a bookmark added since", async () => {
    const { one, two, stored } = await twoWindows();
    await one((g) => ops.deleteLink(g, 2));
    await one((g) => ops.createLink(g, { groupId: 1, title: "Bread", url: "https://example.com/bread" }));
    await two((g) => ops.deleteLink(g, 2)).catch(refused);
    expect(await stored()).toEqual([["Work", "Work page", "Bread"], ["Trips"]]);
  });
});
