import type { KitAppProps } from "@imbatranim/ui";
import { Bookmarks } from "./Bookmarks";
import { bookmarksSource } from "./commandSource";

export function App({ windowId }: KitAppProps) {
  return <Bookmarks windowId={windowId} />;
}

export const commandSources = [bookmarksSource];
