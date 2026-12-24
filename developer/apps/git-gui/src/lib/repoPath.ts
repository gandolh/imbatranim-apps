import type { OpenRepo } from "../types";

export function gitPath(repo: OpenRepo): string {
  return repo.top ?? repo.path;
}

export function filePath(repo: OpenRepo, listedPath: string): string {
  const folder = gitPath(repo);
  return folder ? `${folder}/${listedPath}` : listedPath;
}
