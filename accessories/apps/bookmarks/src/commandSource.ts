import type { CommandSource, CommandSourceContext, CommandItem } from "@imbatranim/ui";
import { bookmarkStore } from "./queries/bookmarksQueries";
import { ordered } from "./store/bookmarkOps";
import { folderPath } from "./tree";
import type { BookmarkLink } from "./types";

const GROUP = "Bookmarks";

const urlCache = new Map<number, string>();

const LIMIT = 8;

export const FRESH_MS = 5_000;

export const bookmarksSource: CommandSource = {
  group: GROUP,

  async search(query: string, ctx: CommandSourceContext): Promise<CommandItem[]> {
    if (!ctx.data) return [];
    try {
      const held = bookmarkStore.get();
      const fresh = held !== undefined && Date.now() - bookmarkStore.loadedAt() < FRESH_MS;
      const groups = ordered(fresh ? held : await bookmarkStore.refresh(ctx.data));
      const needle = query.trim().toLowerCase();

      const matches: { link: BookmarkLink; path: string }[] = [];
      for (const group of groups) {
        const path = folderPath(groups, group.id);
        for (const link of group.links) {
          urlCache.set(link.id, link.url);
          if (
            needle === "" ||
            link.title.toLowerCase().includes(needle) ||
            link.url.toLowerCase().includes(needle) ||
            path.toLowerCase().includes(needle)
          ) {
            matches.push({ link, path });
          }
        }
      }

      return matches.slice(0, LIMIT).map(({ link, path }) => ({
        id: `bookmark:${link.id}`,
        label: link.title,
        subtitle: path ? `${path} · ${link.url}` : link.url,
        group: GROUP,
      }));
    } catch {
      return [];
    }
  },

  activate(item: CommandItem): void {
    const id = parseInt(item.id.replace(/^bookmark:/, ""), 10);
    const url = urlCache.get(id);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  },
};
