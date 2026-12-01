export const STOP_EXECUTION = 1;

type Disposable = { dispose: () => void };

export type CalculationEvents = {
  calculationStart: (cb: (forceCalculation: boolean) => void) => Disposable;
  calculationEnd: (cb: (functionsExecutedState: number) => void) => Disposable;
};

export class FirstCalculationTimeoutError extends Error {
  constructor() {
    super("The formulas are still calculating, so the spreadsheet was not saved. Try again later.");
    this.name = "FirstCalculationTimeoutError";
  }
}

export type FirstCalculation = {
  reset: () => void;
  pending: () => boolean;
  whenDone: (timeoutMs: number) => Promise<void>;
  dispose: () => void;
};

type Waiter = { resolve: () => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> };

export function trackFirstCalculation(events: CalculationEvents): FirstCalculation {
  let state: "idle" | "running" | "done" = "idle";
  let waiters: Waiter[] = [];

  const settle = (fn: (w: Waiter) => void) => {
    const current = waiters;
    waiters = [];
    for (const w of current) {
      clearTimeout(w.timer);
      fn(w);
    }
  };

  const starts = events.calculationStart(() => {
    if (state === "idle") state = "running";
  });
  const ends = events.calculationEnd((executed) => {
    if (state === "done" || executed === STOP_EXECUTION) return;
    state = "done";
    settle((w) => w.resolve());
  });

  return {
    reset: () => {
      state = "idle";
      settle((w) => w.resolve());
    },
    pending: () => state === "running",
    whenDone: (timeoutMs) => {
      if (state !== "running") return Promise.resolve();
      return new Promise<void>((resolve, reject) => {
        const waiter: Waiter = {
          resolve,
          reject,
          timer: setTimeout(() => {
            waiters = waiters.filter((w) => w !== waiter);
            reject(new FirstCalculationTimeoutError());
          }, timeoutMs),
        };
        waiters.push(waiter);
      });
    },
    dispose: () => {
      starts.dispose();
      ends.dispose();
      settle((w) => w.reject(new Error("The spreadsheet was closed.")));
    },
  };
}
