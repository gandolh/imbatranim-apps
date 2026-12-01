import { houseStyle } from "./vendor/house-style/eslint.config.js";
import reactRefresh from "eslint-plugin-react-refresh";

const APP_SOURCE = ["apps/*/src", "accessories/apps/*/src", "developer/apps/*/src", "games/apps/*/src"];
const APP_FILES = APP_SOURCE.map((dir) => `${dir}/**/*.{ts,tsx}`);

const KIT_IMPORTS = [
  {
    group: ["@imbatranim/core", "@imbatranim/core/*"],
    message: "The desktop's own package. An app reaches the OS through useSystem() and the kit, never core.",
  },
  {
    group: ["@imbatranim/ui/*"],
    message: 'The kit is lent as one module: import from "@imbatranim/ui".',
  },
];

const PDF_FIRST_PAGE_MESSAGE =
  "The engine (pdf-lib) loads after the first page: type imports only here; values come from app/engine.ts.";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web: [...APP_SOURCE, "games/shared/src", "accessories/shared/src", "developer/shared/src", "packages/shared/src"],
    server: "server/src",
    scripts: ["tools"],
    defaultExports: ["tools/browser/globalSetup.ts", "tools/browser/globalTeardown.ts"],
    assertFunctionNames: ["expect", "expectTypeOf", "expectPoint", "expectLine", "expectSameDrawing"],
    ignores: ["dist/**", "**/dist/**"],
  }),
  {
    name: "imbatranim-apps/react-refresh",
    files: ["**/*.{ts,tsx}"],
    ...reactRefresh.configs.vite,
  },
  {
    name: "imbatranim-apps/build-env",
    files: ["packages/shared/src/build/**"],
    rules: { "n/no-process-env": "off" },
  },
  {
    name: "imbatranim-apps/kit-imports",
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: KIT_IMPORTS }],
    },
  },
  {
    name: "imbatranim-apps/base-ui-imports",
    files: APP_FILES,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...KIT_IMPORTS,
            {
              group: ["@base-ui/react", "@base-ui/react/*"],
              message: 'Apps import only the kit: use the component from "@imbatranim/ui", never Base UI directly.',
            },
          ],
        },
      ],
    },
  },
  {
    name: "imbatranim-apps/pdf-engine-node-entry",
    files: ["apps/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@pdfcore/engine/node", "@pdfcore/engine/src/*"],
              message:
                "The engine's Node entry and its internals stay out of the browser build: import '@pdfcore/engine' (types) or load it as app/engine.ts does.",
            },
          ],
        },
      ],
    },
  },
  {
    name: "imbatranim-apps/pdf-first-page",
    files: ["apps/pdf/src/**/*.{ts,tsx}"],
    ignores: [
      "apps/pdf/src/**/*.test.{ts,tsx}",
      "apps/pdf/src/app/engineModule.ts",
      "apps/pdf/src/panels/**",
      "apps/pdf/src/forms/**",
      "apps/pdf/src/organize/**",
      "apps/pdf/src/editor/AnnotateToolbar.tsx",
      "apps/pdf/src/editor/PageAnnotateLayer.tsx",
      "apps/pdf/src/editor/SignatureDialog.tsx",
    ],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "@pdfcore/engine", allowTypeImports: true, message: PDF_FIRST_PAGE_MESSAGE },
            {
              name: "@pdfcore/engine/browser",
              allowTypeImports: true,
              message: PDF_FIRST_PAGE_MESSAGE,
            },
            {
              name: "pdfjs-dist",
              allowTypeImports: true,
              message: "pdf.js is a dynamic import (reader/pdfjs.ts): type imports only here.",
            },
          ],
          patterns: [
            {
              group: ["@pdfcore/engine/node", "@pdfcore/engine/src/*"],
              message: "The engine's Node entry and its internals stay out of the browser build.",
            },
            {
              group: [
                "**/panels/*",
                "**/forms/*",
                "**/organize/*",
                "**/editor/AnnotateToolbar",
                "**/editor/PageAnnotateLayer",
                "**/editor/SignatureDialog",
                "**/app/engineModule",
              ],
              allowTypeImports: true,
              message: "Loaded after the first page: reach it through lazy.ts (or app/engine.ts).",
            },
          ],
        },
      ],
    },
  },
  {
    name: "imbatranim-apps/app-entry",
    files: ["**/apps/*/src/App.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    name: "imbatranim-apps/test-exports",
    files: ["**/*.test.{ts,tsx}", "packages/shared/src/testing/**", "packages/shared/test/**"],
    rules: { "react-refresh/only-export-components": "off" },
  },
];
