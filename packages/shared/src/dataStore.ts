import { useEffect, useSyncExternalStore } from "react";
import { FileConflictError, type DataKind, type SystemData, type SystemHandle } from "@imbatranim/ui";

export type Loaded<S> = {
  state: S;
  contents: Map<string, string>;
  versions: Map<string, string | null>;
  repaired?: boolean;
};

export type DataStoreFiles<S> = {
  load(data: SystemData): Promise<Loaded<S>>;
  serialize(state: S): Map<string, string>;
  keep?: ReadonlySet<string>;
};

const ATTEMPTS = 3;

export type DataStore<S> = {
  get(): S | undefined;
  failed(): boolean;
  loadedAt(): number;
  subscribe(listener: () => void): () => void;
  refresh(data: SystemData): Promise<S>;
  change<R>(data: SystemData, op: (state: S) => { next: S; result: R }): Promise<R>;
  reset(): void;
};

export function createDataStore<S>(files: DataStoreFiles<S>): DataStore<S> {
  let loaded: Loaded<S> | undefined;
  let shown: S | undefined;
  let loadFailed = false;
  let loadedAt = 0;
  let turn: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());
  const show = (state: S | undefined) => {
    shown = state;
    emit();
  };

  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = turn.then(work, work);
    turn = run.catch(() => undefined);
    return run;
  }

  async function load(data: SystemData): Promise<Loaded<S>> {
    try {
      const next = await readRepaired(data);
      loaded = next;
      loadFailed = false;
      loadedAt = Date.now();
      show(next.state);
      return next;
    } catch (err) {
      if (loaded === undefined) {
        loadFailed = true;
        emit();
      }
      throw err;
    }
  }

  async function readRepaired(data: SystemData): Promise<Loaded<S>> {
    for (let attempt = 1; ; attempt++) {
      const read = await files.load(data);
      if (!read.repaired) return read;
      try {
        return await save(data, read, read.state);
      } catch (err) {
        if (!(err instanceof FileConflictError) || attempt >= ATTEMPTS) return read;
      }
    }
  }

  async function save(data: SystemData, base: Loaded<S>, next: S): Promise<Loaded<S>> {
    const after = files.serialize(next);
    const contents = new Map(base.contents);
    const versions = new Map(base.versions);
    const changed = [...after].filter(([path, text]) => base.contents.get(path) !== text);
    for (const [path, text] of changed) {
      const { version } = await data.write(path, text, {
        expected: base.versions.get(path) ?? null,
      });
      contents.set(path, text);
      versions.set(path, version);
    }
    for (const path of base.contents.keys()) {
      if (after.has(path) || files.keep?.has(path)) continue;
      const version = base.versions.get(path);
      await data.remove(path, version ? { expected: version } : undefined);
      contents.delete(path);
      versions.delete(path);
    }
    return { state: next, contents, versions };
  }

  return {
    get: () => shown,
    failed: () => loadFailed,
    loadedAt: () => loadedAt,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh(data) {
      return inTurn(async () => (await load(data)).state);
    },
    change(data, op) {
      return inTurn(async () => {
        let base = loaded ?? (await load(data));
        for (let attempt = 1; ; attempt++) {
          const { next, result } = op(base.state);
          show(next);
          try {
            loaded = await save(data, base, next);
            loadedAt = Date.now();
            return result;
          } catch (err) {
            const fresh = await load(data).catch(() => undefined);
            if (!fresh) show(loaded?.state);
            if (!(err instanceof FileConflictError) || attempt >= ATTEMPTS || !fresh) throw err;
            base = fresh;
          }
        }
      });
    },
    reset() {
      loaded = undefined;
      shown = undefined;
      loadFailed = false;
      loadedAt = 0;
      turn = Promise.resolve();
      emit();
    },
  };
}

export function dataOf(system: Pick<SystemHandle, "data">): SystemData {
  if (!system.data) {
    throw new Error("This desktop keeps no app data folders yet; update imbatranimOS.");
  }
  return system.data;
}

export function inFolder(data: SystemData, kind: DataKind): SystemData {
  return {
    read: (path, opts) => data.read(path, { ...opts, kind }),
    write: (path, content, opts) => data.write(path, content, { ...opts, kind }),
    list: (path, opts) => data.list(path, { ...opts, kind }),
    remove: (path, opts) => data.remove(path, { ...opts, kind }),
  };
}

export function useDataStore<S>(
  store: DataStore<S>,
  system: Pick<SystemHandle, "data">,
  options: { refreshMs?: number; onLoadFailed?: (err: unknown) => void } = {},
): { data: S | undefined; isPending: boolean } {
  const state = useSyncExternalStore(store.subscribe, store.get);
  const failed = useSyncExternalStore(store.subscribe, store.failed);
  const { refreshMs, onLoadFailed } = options;
  useEffect(() => {
    let reported = false;
    const read = () => {
      let data: SystemData;
      try {
        data = dataOf(system);
      } catch (err) {
        if (!reported) onLoadFailed?.(err);
        reported = true;
        return;
      }
      store.refresh(data).catch((err: unknown) => {
        if (!reported) onLoadFailed?.(err);
        reported = true;
      });
    };
    read();
    if (refreshMs === undefined) return;
    const id = setInterval(read, refreshMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, system, refreshMs]);
  return { data: state, isPending: state === undefined && !failed };
}

export type Action<V, R> = {
  mutate(vars: V, options?: { onSuccess?: (result: R) => void; onError?: (err: unknown) => void }): void;
  mutateAsync(vars: V): Promise<R>;
};

export function action<V, R>(run: (vars: V) => Promise<R>, onError: (err: unknown) => void): Action<V, R> {
  return {
    mutate(vars, options) {
      Promise.resolve(vars)
        .then(run)
        .then(
          (result) => options?.onSuccess?.(result),
          (err: unknown) => {
            onError(err);
            options?.onError?.(err);
          },
        );
    },
    mutateAsync(vars) {
      return Promise.resolve(vars)
        .then(run)
        .catch((err: unknown) => {
          onError(err);
          throw err;
        });
    },
  };
}
