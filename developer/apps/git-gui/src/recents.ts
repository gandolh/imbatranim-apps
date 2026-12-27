import type { SystemData } from "@imbatranim/ui";
import { createDataStore, type DataStoreFiles, type Loaded } from "../../../../packages/shared/src/dataStore";
import type { RecentRepo } from "./types";

export const RECENTS_FILE = "recents.json";
export const MAX_RECENT_REPOS = 10;

type RecentsFile = { repos: RecentRepo[] };

const text = (doc: RecentsFile) => `${JSON.stringify(doc, null, 2)}\n`;

export function readRepos(content: string): RecentRepo[] {
  let doc: unknown;
  try {
    doc = JSON.parse(content);
  } catch {
    return [];
  }
  const repos = (doc as { repos?: unknown } | null)?.repos;
  if (!Array.isArray(repos)) return [];
  return repos
    .filter((r: Partial<RecentRepo>): r is RecentRepo => typeof r?.root === "string" && typeof r.path === "string")
    .map(({ root, path, top }) => ({ root, path, ...(typeof top === "string" && { top }) }))
    .slice(0, MAX_RECENT_REPOS);
}

const recentsFiles: DataStoreFiles<RecentRepo[]> = {
  async load(data: SystemData): Promise<Loaded<RecentRepo[]>> {
    const file = await data.read(RECENTS_FILE);
    const content = file?.content ?? text({ repos: [] });
    return {
      state: file ? readRepos(content) : [],
      contents: new Map([[RECENTS_FILE, content]]),
      versions: new Map([[RECENTS_FILE, file?.version ?? null]]),
    };
  },
  serialize(repos) {
    return new Map([[RECENTS_FILE, text({ repos })]]);
  },
  keep: new Set([RECENTS_FILE]),
};

export const recentsStore = createDataStore<RecentRepo[]>(recentsFiles);

const same = (a: RecentRepo, b: RecentRepo) => a.root === b.root && a.path === b.path;

export function remembered(repos: RecentRepo[], repo: RecentRepo): RecentRepo[] {
  const { root, path, top } = repo;
  const entry = { root, path, ...(top !== undefined && top !== path && { top }) };
  return [entry, ...repos.filter((r) => !same(r, repo))].slice(0, MAX_RECENT_REPOS);
}

export function forgotten(repos: RecentRepo[], repo: RecentRepo): RecentRepo[] {
  return repos.filter((r) => !same(r, repo));
}
