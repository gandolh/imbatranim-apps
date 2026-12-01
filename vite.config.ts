import { defineConfig } from "vite";
import { osBuildConfig } from "./packages/shared/src/build/index.ts";

export default defineConfig(osBuildConfig({ root: import.meta.dirname }));
