export type GitStatusEntry = {
  index: string;
  worktree: string;
  path: string;
  origPath?: string;
  staged: boolean;
};

export type GitCommit = {
  hash: string;
  authorName: string;
  authorEmail: string;
  date: string;
  subject: string;
};

export type StatusResponse = { top?: string; entries: GitStatusEntry[] };
export type LogResponse = { commits: GitCommit[] };
export type DiffResponse = { diff: string };
export type CommitResponse = { output: string };

export type GitRoot = { id: string; label: string };

export const GIT_ROOTS: GitRoot[] = [
  { id: "home", label: "Home" },
  { id: "notes", label: "Notes" },
];

export type BranchesResponse = {
  branches: { name: string; current: boolean }[];
  current: string | null;
  detached: boolean;
  dirty: boolean;
};

export type StashEntry = { index: number; label: string };
export type StashListResponse = { stashes: StashEntry[] };
// `top` is the top folder of the repository that `path` is in, once git has named one.
export type RecentRepo = { root: string; path: string; top?: string };
export type OpenRepo = RecentRepo;
