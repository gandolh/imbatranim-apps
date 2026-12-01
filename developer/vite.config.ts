import { join } from "node:path";
import { defineConfig } from "vite";
import { osBuildConfig } from "../packages/shared/src/build/index.ts";

const repo = join(import.meta.dirname, "..");

export default defineConfig(
  osBuildConfig({
    root: import.meta.dirname,
    vendorDir: join(repo, "vendor", "imbatranim-ui"),
    sharedDir: join(import.meta.dirname, "shared", "src"),
  }),
);
