import { fork } from "node:child_process";
import { CONVERT_TIMEOUT_MS, type DwgFailureKind } from "@imbatranim-office/shared/dwg";
import type { ConverterReply, ConverterRequest } from "./converter.ts";

type ConvertResult = { ok: true; dxf: Uint8Array } | { ok: false; error: DwgFailureKind };

export type Converter = (dwg: Uint8Array) => Promise<ConvertResult>;

export type ClosableConverter = Converter & { close: () => void };

const KILL_GRACE_MS = 1000;

export type ConverterOptions = {
  timeoutMs?: number;
  maxWaiting?: number;
  entry?: URL;
  log: (line: string) => void;
};

function runChild(
  dwg: Uint8Array,
  entry: URL,
  timeoutMs: number,
  log: (line: string) => void,
  onStart: (stop: () => void) => void,
): Promise<ConvertResult> {
  return new Promise((resolve) => {
    const child = fork(entry, [], { serialization: "advanced", stdio: "inherit" });
    let settled = false;
    const finish = (result: ConvertResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
      resolve(result);
    };
    const timer = setTimeout(() => {
      log(`conversion stopped after ${timeoutMs} ms`);
      finish({ ok: false, error: "timeout" });
    }, timeoutMs);
    child.once("message", (reply: ConverterReply) => {
      if (reply.ok) return finish({ ok: true, dxf: reply.dxf });
      log(`conversion failed: ${reply.detail}`);
      finish({ ok: false, error: "unreadable" });
    });
    child.once("error", (err) => {
      log(`converter did not start: ${String(err)}`);
      finish({ ok: false, error: "failed" });
    });
    child.once("exit", (code, signal) => {
      if (settled) return;
      log(`converter exited (${signal ?? code}) without an answer`);
      finish({ ok: false, error: "unreadable" });
    });
    onStart(() => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      log(`converter closed with a conversion running: stopping pid ${child.pid}`);
      child.kill("SIGTERM");
      const grace = setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS);
      grace.unref();
      child.once("exit", () => clearTimeout(grace));
      resolve({ ok: false, error: "failed" });
    });
    child.send({ dwg } satisfies ConverterRequest);
  });
}

export function createConverter(options: ConverterOptions): ClosableConverter {
  const timeoutMs = options.timeoutMs ?? CONVERT_TIMEOUT_MS;
  const maxWaiting = options.maxWaiting ?? 3;
  const entry = options.entry ?? new URL("./converter.ts", import.meta.url);
  const { log } = options;
  let tail: Promise<unknown> = Promise.resolve();
  let waiting = 0;
  let closed = false;
  let stopRunning: (() => void) | undefined;
  const refused: ConvertResult = { ok: false, error: "failed" };

  const convert: Converter = (dwg) => {
    if (closed) return Promise.resolve(refused);
    if (waiting >= maxWaiting) return Promise.resolve({ ok: false, error: "busy" });
    waiting++;
    const run = tail.then(() => {
      waiting--;
      if (closed) return refused;
      return runChild(dwg, entry, timeoutMs, log, (stop) => {
        stopRunning = stop;
      }).finally(() => {
        stopRunning = undefined;
      });
    });
    tail = run.catch(() => undefined);
    return run;
  };

  return Object.assign(convert, {
    close: () => {
      closed = true;
      stopRunning?.();
    },
  });
}
