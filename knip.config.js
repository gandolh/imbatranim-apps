import preset from "./vendor/house-style/knip.json" with { type: "json" };

const TAILWIND_BUILD = ["@tailwindcss/node", "@tailwindcss/oxide", "tailwindcss"];

export default {
  ...preset,
  ignore: [...preset.ignore, "packages/shared/test/fixtures/**", "design/**"],
  workspaces: {
    ".": { entry: ["tools/browser/*.ts"] },
    "apps/cad": { entry: ["harness/main.tsx", "harness/perf.ts", "harness/vite.config.ts"] },
    "packages/pdfcore-engine": {
      ignore: [
        "src/adapters/native/index.ts",
        "src/adapters/pdf-lib/index.ts",
        "src/adapters/pdfjs/index.ts",
        "src/api/index.ts",
        "src/model/index.ts",
      ],
    },
    "packages/shared": { ignoreDependencies: ["pdfjs-dist"] },
    accessories: { ignoreDependencies: [...TAILWIND_BUILD, "react-dom"] },
    developer: { ignoreDependencies: TAILWIND_BUILD },
    games: { ignoreDependencies: [...TAILWIND_BUILD, "react-dom"] },
  },
};
