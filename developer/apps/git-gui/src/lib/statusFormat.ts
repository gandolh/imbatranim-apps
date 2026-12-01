import type { GitStatusEntry } from "../types";

export function codeLabel(code: string): string {
  switch (code) {
    case "M":
      return "Modified";
    case "A":
      return "Added";
    case "D":
      return "Deleted";
    case "R":
      return "Renamed";
    case "C":
      return "Copied";
    case "U":
      return "Unmerged";
    case "?":
      return "Untracked";
    case "!":
      return "Ignored";
    default:
      return "";
  }
}

export function badgeCode(entry: GitStatusEntry): string {
  if (entry.staged) return entry.index;
  if (entry.worktree !== " ") return entry.worktree;
  return entry.index !== " " ? entry.index : "?";
}

export function codeColor(code: string): string {
  switch (code) {
    case "A":
      return "text-primary";
    case "M":
    case "R":
    case "C":
      return "text-tertiary";
    case "D":
      return "text-error";
    case "?":
      return "text-on-surface-variant";
    default:
      return "text-on-surface-variant";
  }
}

export function partitionEntries(entries: GitStatusEntry[]): {
  staged: GitStatusEntry[];
  unstaged: GitStatusEntry[];
} {
  const staged: GitStatusEntry[] = [];
  const unstaged: GitStatusEntry[] = [];
  for (const e of entries) {
    if (e.staged) staged.push(e);
    const hasWorktreeChange = e.worktree !== " " && e.worktree !== "";
    if (hasWorktreeChange) unstaged.push(e);
  }
  return { staged, unstaged };
}
