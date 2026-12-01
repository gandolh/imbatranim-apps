import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export function report(name: string, row: Record<string, unknown>): void {
  const dir = process.env.REPORT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, `${name}.jsonl`), `${JSON.stringify(row)}\n`);
}
