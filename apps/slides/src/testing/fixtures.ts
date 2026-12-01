import { readFileSync } from "node:fs";
import { join } from "node:path";

export type FixtureName = "anim.pptx" | "notes.pptx" | "theme.pptx";

export function fixture(name: FixtureName): Uint8Array {
  return new Uint8Array(readFileSync(join(__dirname, "..", "engine", "__fixtures__", name)));
}
