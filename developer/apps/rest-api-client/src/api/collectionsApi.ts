import { FileConflictError, type SystemHandle } from "@imbatranim/ui";
import type { RestClientData } from "../types";

const DATA_PATH = "collections.json";
const LEGACY_DIR = ".config/rest-client";
const LEGACY = { root: "home", path: `${LEGACY_DIR}/collections.json` } as const;
export const LEGACY_FILE: FileRef = LEGACY;

const MAX_HISTORY = 50;

export type CollectionsSystem = Pick<SystemHandle, "data" | "http">;

export const EMPTY_DATA: RestClientData = {
  collections: [],
  history: [],
  environments: [],
  activeEnvId: null,
};

export type FileRef = { root: string; path: string };

export const DATA_FILE: FileRef = {
  root: "home",
  path: `.local/share/imbatranim/rest-api-client/${DATA_PATH}`,
};

function normalize(raw: unknown): RestClientData {
  const doc = (raw ?? {}) as Partial<RestClientData>;
  const collections = Array.isArray(doc.collections) ? doc.collections : [];
  const history = Array.isArray(doc.history) ? doc.history : [];
  const environments = Array.isArray(doc.environments)
    ? doc.environments.filter((env) => typeof env?.id === "string" && Array.isArray(env?.vars))
    : [];
  const activeEnvId =
    typeof doc.activeEnvId === "string" && environments.some((e) => e.id === doc.activeEnvId) ? doc.activeEnvId : null;
  return { collections, history: history.slice(0, MAX_HISTORY), environments, activeEnvId };
}

export type LoadResult =
  | { status: "ok"; data: RestClientData; version: string }
  | { status: "missing"; earlier?: FileRef }
  | { status: "failed"; error: string; malformed: boolean; file?: FileRef };

function httpStatus(err: unknown): number | undefined {
  const status = (err as { response?: { status?: unknown } })?.response?.status;
  return typeof status === "number" ? status : undefined;
}

function failed(err: unknown, what: string): LoadResult {
  const status = httpStatus(err);
  const message = (err as { message?: unknown })?.message;
  return {
    status: "failed",
    error: status
      ? `${what} answered ${status}`
      : typeof message === "string" && message
        ? message
        : "the file could not be read",
    malformed: false,
  };
}

function parse(content: string, file: FileRef): LoadResult | RestClientData {
  try {
    return normalize(JSON.parse(content));
  } catch (err) {
    // V8's message already carries the position ("… at position 42 (line 3 column 5)").
    return {
      status: "failed",
      error: `collections.json is not valid JSON: ${(err as Error).message}`,
      malformed: true,
      file,
    };
  }
}

const isResult = (value: LoadResult | RestClientData): value is LoadResult => "status" in value;

export async function loadData(system: CollectionsSystem): Promise<LoadResult> {
  return load(system, 2);
}

async function load(system: CollectionsSystem, attempts: number): Promise<LoadResult> {
  const data = system.data;
  if (!data) {
    return { status: "failed", error: "this desktop keeps no app data", malformed: false };
  }
  let stored;
  try {
    stored = await data.read(DATA_PATH);
  } catch (err) {
    return failed(err, "the data folder");
  }
  if (!stored) return moveLegacy(system, data, attempts);

  const parsed = parse(stored.content, DATA_FILE);
  if (isResult(parsed)) return parsed;
  await dropLegacy(system, stored.content);
  return { status: "ok", data: parsed, version: stored.version };
}

async function moveLegacy(
  system: CollectionsSystem,
  data: NonNullable<CollectionsSystem["data"]>,
  attempts: number,
): Promise<LoadResult> {
  let legacy: string;
  try {
    const res = await system.http.get<{ content: string }>("/files/content", { params: LEGACY });
    legacy = res.data.content;
  } catch (err) {
    const status = httpStatus(err);
    if (status === 404) return { status: "missing" };
    if (status === 403) return { status: "missing", earlier: LEGACY };
    return failed(err, "the files service");
  }
  const parsed = parse(legacy, LEGACY);
  if (isResult(parsed)) return parsed;

  let version: string;
  try {
    ({ version } = await data.write(DATA_PATH, legacy, { expected: null }));
  } catch (err) {
    if (err instanceof FileConflictError && attempts > 0) return load(system, attempts - 1);
    return failed(err, "the data folder");
  }
  const back = await data.read(DATA_PATH).catch(() => null);
  if (back?.content === legacy) await dropLegacy(system, legacy);
  return { status: "ok", data: parsed, version };
}

async function dropLegacy(system: CollectionsSystem, copy: string): Promise<void> {
  try {
    const legacy = await system.http.get<{ content: string }>("/files/content", {
      params: LEGACY,
    });
    if (legacy.data.content !== copy) return;
    await system.http.delete("/files", { params: LEGACY });
    const rest = await system.http.get<unknown[]>("/files", {
      params: { root: LEGACY.root, path: LEGACY_DIR },
    });
    if (Array.isArray(rest.data) && rest.data.length === 0) {
      await system.http.delete("/files", { params: { root: LEGACY.root, path: LEGACY_DIR } });
    }
  } catch {
    // No old doc (the usual answer), or it couldn't go yet: the next load tries again.
  }
}

export async function saveData(
  system: CollectionsSystem,
  data: RestClientData,
  expected: string | null,
): Promise<string> {
  if (!system.data) throw new Error("this desktop keeps no app data");
  const bounded: RestClientData = {
    collections: data.collections,
    history: data.history.slice(0, MAX_HISTORY),
    environments: data.environments,
    activeEnvId: data.activeEnvId,
  };
  const { version } = await system.data.write(DATA_PATH, JSON.stringify(bounded, null, 2), {
    expected,
  });
  return version;
}
