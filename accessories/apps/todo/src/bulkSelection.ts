export function pruneSelection(selected: ReadonlySet<number>, visibleIds: ReadonlySet<number>): Set<number> {
  const next = new Set<number>();
  for (const id of selected) if (visibleIds.has(id)) next.add(id);
  return next;
}

export function hasHiddenSelection(selected: ReadonlySet<number>, visibleIds: ReadonlySet<number>): boolean {
  for (const id of selected) if (!visibleIds.has(id)) return true;
  return false;
}
