import type { IWorkbookData } from "@univerjs/presets";
import type { ParseResult } from "./xlsxMapping";
import type { WorkerReply, WorkerRequest } from "./xlsxWorker";

const REQUEST_TIMEOUT_MS = 120_000;

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<
  number,
  {
    resolve: (value: unknown) => void;
    reject: (reason: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }
>();

function killWorker(message: string): void {
  for (const entry of pending.values()) {
    clearTimeout(entry.timer);
    entry.reject(new Error(message));
  }
  pending.clear();
  worker?.terminate();
  worker = null;
}

let holders = 0;

function stopIfIdle(): void {
  if (holders > 0 || pending.size > 0 || !worker) return;
  worker.terminate();
  worker = null;
}

export function retainXlsxWorker(): () => void {
  holders++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders--;
    stopIfIdle();
  };
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./xlsxWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (ev: MessageEvent<WorkerReply>) => {
      const reply = ev.data;
      const entry = pending.get(reply.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(reply.id);
      if ("error" in reply) {
        entry.reject(new Error(reply.error));
      } else {
        entry.resolve(reply.result);
      }
      stopIfIdle();
    };
    worker.onerror = (ev) => killWorker(ev.message || "xlsx worker crashed");
    worker.onmessageerror = () => killWorker("xlsx worker received an uncloneable message");
  }
  return worker;
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

function request<T>(msg: DistributiveOmit<WorkerRequest, "id">, transfer: Transferable[] = []): Promise<T> {
  const w = getWorker();
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      killWorker("The spreadsheet engine stopped responding.");
    }, REQUEST_TIMEOUT_MS);
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject, timer });
    w.postMessage({ ...msg, id }, transfer);
  });
}

export function xlsxToUniver(bytes: ArrayBuffer): Promise<ParseResult> {
  return request<ParseResult>({ kind: "parse", bytes }, [bytes]);
}

export function univerToXlsx(snapshot: IWorkbookData): Promise<ArrayBuffer> {
  return request<ArrayBuffer>({ kind: "serialize", snapshot });
}
