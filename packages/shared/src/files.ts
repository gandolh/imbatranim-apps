import type { FileChoice } from "@imbatranim/ui";

export function folderOf(file: FileChoice): FileChoice {
  const cut = file.path.lastIndexOf("/");
  return { root: file.root, path: cut < 0 ? "" : file.path.slice(0, cut) };
}
