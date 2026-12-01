export function shouldClearDirty(outcome: {
  uploaded: boolean;
  editCountBefore: number;
  editCountAfter: number;
}): boolean {
  if (!outcome.uploaded) return false;
  return outcome.editCountAfter === outcome.editCountBefore;
}
