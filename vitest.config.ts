import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { pdfjsWasm } from "./packages/shared/src/build/pdfjsWasm.ts";

export default defineConfig({
  plugins: [pdfjsWasm({ root: import.meta.dirname })],
  resolve: {
    alias: [
      {
        find: /^@imbatranim\/ui$/,
        replacement: fileURLToPath(new URL("./vendor/imbatranim-ui/src/index.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "node",
    execArgv: ["--no-experimental-webstorage"],
    include: [
      "apps/*/src/**/*.test.{ts,tsx}",
      "packages/*/src/**/*.test.{ts,tsx}",
      "server/src/**/*.test.ts",
      "games/apps/*/src/**/*.test.{ts,tsx}",
      "games/shared/src/**/*.test.{ts,tsx}",
      "accessories/apps/*/src/**/*.test.{ts,tsx}",
      "accessories/shared/src/**/*.test.{ts,tsx}",
      "developer/apps/*/src/**/*.test.{ts,tsx}",
      "developer/shared/src/**/*.test.{ts,tsx}",
      "tools/*.test.ts",
    ],
  },
});
