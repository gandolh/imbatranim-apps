import type { BookmarkGroup, BookmarkLink } from "./types";
import { normaliseUrl } from "./urlNormalise";
import type { ParsedFolder, ParsedLink } from "./netscape";

export type TreeNode = {
  group: BookmarkGroup;
  children: TreeNode[];
  depth: number;
};

export type Row =
  | { kind: "folder"; group: BookmarkGroup; depth: number; childCount: number }
  | { kind: "link"; link: BookmarkLink; depth: number };

export function buildTree(groups: BookmarkGroup[]): TreeNode[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const childrenOf = new Map<number | null, BookmarkGroup[]>();
  for (const group of groups) {
    const parentId = group.parentId !== null && byId.has(group.parentId) ? group.parentId : null;
    const bucket = childrenOf.get(parentId);
    if (bucket) bucket.push(group);
    else childrenOf.set(parentId, [group]);
  }

  const seen = new Set<number>();
  const build = (parentId: number | null, depth: number): TreeNode[] =>
    (childrenOf.get(parentId) ?? [])
      .filter((group) => {
        if (seen.has(group.id)) return false;
        seen.add(group.id);
        return true;
      })
      .map((group) => ({ group, children: build(group.id, depth + 1), depth }));

  const roots = build(null, 0);
  for (const group of groups) {
    if (seen.has(group.id)) continue;
    seen.add(group.id);
    roots.push({ group, children: build(group.id, 1), depth: 0 });
  }

  return roots;
}

export function toRows(nodes: TreeNode[], expanded: ReadonlySet<number>): Row[] {
  const rows: Row[] = [];
  const walk = (list: TreeNode[]) => {
    for (const node of list) {
      rows.push({
        kind: "folder",
        group: node.group,
        depth: node.depth,
        childCount: node.children.length + node.group.links.length,
      });
      if (!expanded.has(node.group.id)) continue;
      for (const link of node.group.links) {
        rows.push({ kind: "link", link, depth: node.depth + 1 });
      }
      walk(node.children);
    }
  };
  walk(nodes);
  return rows;
}

export type SearchResult = {
  nodes: TreeNode[];
  expand: Set<number>;
  matches: number;
};

export function searchTree(nodes: TreeNode[], query: string): SearchResult {
  const needle = query.trim().toLowerCase();
  if (needle === "") return { nodes, expand: new Set(), matches: 0 };

  const expand = new Set<number>();
  let matches = 0;

  const linkMatches = (link: BookmarkLink) =>
    link.title.toLowerCase().includes(needle) || link.url.toLowerCase().includes(needle);

  const prune = (list: TreeNode[]): TreeNode[] => {
    const kept: TreeNode[] = [];
    for (const node of list) {
      const nameHit = node.group.name.toLowerCase().includes(needle);
      const children = prune(node.children);
      const links = nameHit ? node.group.links : node.group.links.filter(linkMatches);
      if (!nameHit && children.length === 0 && links.length === 0) continue;
      matches += links.length;
      expand.add(node.group.id);
      kept.push({
        group: { ...node.group, links },
        children,
        depth: node.depth,
      });
    }
    return kept;
  };

  return { nodes: prune(nodes), expand, matches };
}

export function subtreeOf(nodes: TreeNode[], id: number): BookmarkGroup[] {
  const find = (list: TreeNode[]): TreeNode | null => {
    for (const node of list) {
      if (node.group.id === id) return node;
      const hit = find(node.children);
      if (hit) return hit;
    }
    return null;
  };
  const collect = (node: TreeNode): BookmarkGroup[] => [node.group, ...node.children.flatMap(collect)];
  const found = find(nodes);
  return found ? collect(found) : [];
}

export function allFolderIds(nodes: TreeNode[]): number[] {
  const ids: number[] = [];
  const walk = (list: TreeNode[]) => {
    for (const node of list) {
      ids.push(node.group.id);
      walk(node.children);
    }
  };
  walk(nodes);
  return ids;
}

export function folderPath(groups: BookmarkGroup[], groupId: number): string {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const names: string[] = [];
  const seen = new Set<number>();
  let cursor: number | null = groupId;
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor);
    const group: BookmarkGroup | undefined = byId.get(cursor);
    if (!group) break;
    names.unshift(group.name);
    cursor = group.parentId;
  }
  return names.join(" / ");
}

export function findDuplicate(groups: BookmarkGroup[], url: string): { link: BookmarkLink; path: string } | null {
  const needle = normaliseUrl(url);
  for (const group of groups) {
    for (const link of group.links) {
      if (normaliseUrl(link.url) === needle) {
        return { link, path: folderPath(groups, group.id) };
      }
    }
  }
  return null;
}

export function dedupeImport(
  folders: ParsedFolder[],
  existing: BookmarkGroup[],
): { folders: ParsedFolder[]; duplicates: number } {
  const known = new Set<string>();
  for (const group of existing) {
    for (const link of group.links) known.add(normaliseUrl(link.url));
  }
  let duplicates = 0;

  const keepLink = (link: ParsedLink) => {
    const key = normaliseUrl(link.url);
    if (known.has(key)) {
      duplicates += 1;
      return false;
    }
    known.add(key);
    return true;
  };

  const prune = (list: ParsedFolder[]): ParsedFolder[] => {
    const kept: ParsedFolder[] = [];
    for (const folder of list) {
      const links = folder.links.filter(keepLink);
      const children = prune(folder.folders);
      if (links.length === 0 && children.length === 0) continue;
      kept.push({ name: folder.name, links, folders: children });
    }
    return kept;
  };

  return { folders: prune(folders), duplicates };
}

export function countTree(folders: ParsedFolder[]): { folders: number; links: number } {
  let folderCount = 0;
  let linkCount = 0;
  const walk = (list: ParsedFolder[]) => {
    for (const folder of list) {
      folderCount += 1;
      linkCount += folder.links.length;
      walk(folder.folders);
    }
  };
  walk(folders);
  return { folders: folderCount, links: linkCount };
}

export function toParsedTree(nodes: TreeNode[]): ParsedFolder[] {
  return nodes.map((node) => ({
    name: node.group.name,
    links: node.group.links.map((link) => ({ title: link.title, url: link.url })),
    folders: toParsedTree(node.children),
  }));
}
