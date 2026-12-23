import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkUtilitiesOnly } from "./cssRule.ts";
import { readKitSnapshot } from "./kitSnapshot.ts";
import { appStylePaths, discoverApps, osBuildConfig } from "./osBuild.ts";
import { PDFJS_WASM_FILES, PDFJS_WASM_OUT_DIR, pdfjsWasmSourceDir } from "./pdfjsWasm.ts";
import { BARE_SHARED_IMPORT } from "./sharedKit.ts";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const fixtures = fileURLToPath(new URL("../../test/fixtures/os/", import.meta.url));
const vendorDir = join(repoRoot, "vendor", "imbatranim-ui");

const outDirs: string[] = [];
afterAll(() => outDirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

async function buildRepo(root: string): Promise<string> {
  const outDir = mkdtempSync(join(tmpdir(), "imbatranim-os-build-"));
  outDirs.push(outDir);
  await build({
    ...osBuildConfig({ root, outDir, vendorDir }),
    configFile: false,
    logLevel: "silent",
  });
  return outDir;
}

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => f.includes("."))
    .map((f) => f.split("\\").join("/"))
    .sort();
}

describe("discoverApps", () => {
  it("takes every apps/<name> with src/App.tsx, sorted, and skips the rest", () => {
    expect(discoverApps(join(fixtures, "good")).map((a) => a.name)).toEqual(["alpha", "beta"]);
  });

  it("refuses an app directory the OS could not serve under its name", () => {
    const root = mkdtempSync(join(tmpdir(), "imbatranim-discover-"));
    outDirs.push(root);
    mkdirSync(join(root, "apps", "My_App", "src"), { recursive: true });
    writeFileSync(join(root, "apps", "My_App", "src", "App.tsx"), "export const App = () => null\n");
    expect(() => discoverApps(root)).toThrow(/lowercase/);
  });
});

describe("the OS build of a two-app suite", () => {
  let out: string;
  beforeAll(async () => {
    out = await buildRepo(join(fixtures, "good"));
  }, 60_000);

  it("writes <app>/app.mjs and <app>/app.css per app, with shared chunks and workers beside them", () => {
    const emitted = files(out);
    expect(emitted).toEqual(expect.arrayContaining(["alpha/app.css", "alpha/app.mjs", "beta/app.css", "beta/app.mjs"]));
    expect(emitted.filter((f) => /^chunks\/.+\.mjs$/.test(f))).toHaveLength(1);
    expect(emitted.filter((f) => /^workers\/sum\.worker-.+\.mjs$/.test(f))).toHaveLength(1);
    expect(emitted.every((f) => /^(alpha|beta|chunks|workers)\//.test(f))).toBe(true);
  });

  it("loads the worker as a file, by a URL relative to the module", () => {
    const alpha = readFileSync(join(out, "alpha", "app.mjs"), "utf8");
    expect(alpha).toMatch(/new URL\("\.\.\/workers\/sum\.worker-[\w-]+\.mjs", import\.meta\.url\)/);
    expect(alpha).not.toMatch(/data:|blob:/);
    const worker = files(out).find((f) => f.startsWith("workers/"))!;
    expect(readFileSync(join(out, worker), "utf8")).toContain("postMessage");
  });

  it("reaches shared chunks by relative imports", () => {
    for (const app of ["alpha", "beta"]) {
      expect(readFileSync(join(out, app, "app.mjs"), "utf8")).toMatch(/from "\.\.\/chunks\/[\w-]+\.mjs"/);
    }
  });

  it("imports none of the five shared specifiers and never reads process.env", () => {
    for (const f of files(out).filter((f) => f.endsWith(".mjs"))) {
      const code = readFileSync(join(out, f), "utf8");
      expect(code, f).not.toMatch(BARE_SHARED_IMPORT);
      expect(code, f).not.toMatch(/\bprocess\.env\b/);
    }
  });

  it("gives each app a stylesheet of its own classes only, kit classes left to the desktop", () => {
    const alpha = readFileSync(join(out, "alpha", "app.css"), "utf8");
    const beta = readFileSync(join(out, "beta", "app.css"), "utf8");
    expect(alpha).toContain(".tracking-widest");
    expect(alpha).not.toContain(".underline");
    expect(beta).toContain(".underline");
    expect(beta).toContain("color:var(--color-primary,var(--accent))");
    expect(beta).not.toContain(".tracking-widest");
    expect(beta).not.toContain("skew-x-12"); // used only in a test file
    // The kit's Button classes come from the desktop's own CSS.
    expect(alpha).not.toContain("bg-surface-container-low");
    expect(checkUtilitiesOnly(alpha)).toEqual([]);
    expect(checkUtilitiesOnly(beta)).toEqual([]);
  });
});

describe("vendor stylesheets", () => {
  let out: string;
  beforeAll(async () => {
    out = await buildRepo(join(fixtures, "vendor-styles"));
  }, 60_000);

  it("copies each declared stylesheet beside app.css, byte for byte but for its dropped rules", () => {
    expect(files(out).filter((f) => f.startsWith("v/"))).toEqual([
      "v/app.css",
      "v/app.mjs",
      "v/extra.css",
      "v/widget.css",
    ]);
    const source = (name: string) => readFileSync(join(fixtures, "vendor-styles", "apps", "v", "lib", name), "utf8");
    expect(readFileSync(join(out, "v", "widget.css"), "utf8")).toBe(source("widget.css"));
    // extra.css declares its `*` rule dropped: gone, and every other byte kept.
    const dropped = "* {\n  scrollbar-width: initial;\n}";
    expect(source("extra.css")).toContain(dropped);
    expect(readFileSync(join(out, "v", "extra.css"), "utf8")).toBe(source("extra.css").replace(dropped, ""));
    // app.css stays utilities only: the vendor's classes are not compiled into it.
    const appCss = readFileSync(join(out, "v", "app.css"), "utf8");
    expect(checkUtilitiesOnly(appCss)).toEqual([]);
    expect(appCss).not.toContain("wd-toolbar");
  });

  it("lists app.css and then the vendor sheets, in declared order, as the descriptor's styles", () => {
    const [app] = discoverApps(join(fixtures, "vendor-styles"));
    expect(appStylePaths(app)).toEqual(["v/app.css", "v/widget.css", "v/extra.css"]);
    expect(app.vendorStyles[0]).toMatchObject({
      specifier: "./lib/widget.css",
      ownAttributes: ["data-widget-root"],
    });
    expect(app.vendorStyles[1].ownAttributes).toEqual([]);
  });

  it("replaces process.env, so a guarded read in bundled code never reaches the browser", () => {
    const mjs = readFileSync(join(out, "v", "app.mjs"), "utf8");
    expect(mjs).not.toMatch(/\bprocess\.env\b/);
    expect(mjs).toContain("FORCE_COLOR");
    // process.env.NODE_ENV is still "production", not a read of the empty object.
    expect(mjs).toContain('"production"');
    expect(mjs).not.toContain("NODE_ENV");
  });
});

describe("the OS build fails", () => {
  it("when a declared drop is not in the vendor stylesheet exactly once", async () => {
    await expect(buildRepo(join(fixtures, "bad-vendor-drop"))).rejects.toThrow(
      /d\/lib\.css \(\.\/lib\/lib\.css\): dropRules do not match the sheet:[\s\S]*"p \{\n {2}margin: 0;\n\}" is in the sheet 2 times as a top-level rule, not once[\s\S]*"\.gone \{\n {2}color: red;\n\}" is in the sheet 0 times/,
    );
  });

  it("when a vendor stylesheet would restyle the desktop", async () => {
    await expect(buildRepo(join(fixtures, "bad-vendor-global"))).rejects.toThrow(
      /g\/lib\.css \(\.\/lib\/lib\.css\) would restyle the desktop[\s\S]*global: "p"[\s\S]*token: ":root" sets the desktop's --spacing/,
    );
  });

  it("when an app stylesheet defines a token", async () => {
    await expect(buildRepo(join(fixtures, "bad-token"))).rejects.toThrow(
      /tokens\/app\.css breaks the CSS rule[\s\S]*token: defines the token --color-brand/,
    );
  });

  it("when an app stylesheet brings preflight", async () => {
    await expect(buildRepo(join(fixtures, "bad-preflight"))).rejects.toThrow(
      /reset\/app\.css breaks the CSS rule[\s\S]*preflight/,
    );
  });

  it("when a worker imports React", async () => {
    await expect(buildRepo(join(fixtures, "bad-worker"))).rejects.toThrow(/inside a worker/);
  });

  it("when App.tsx does not export App", async () => {
    await expect(buildRepo(join(fixtures, "no-app-export"))).rejects.toThrow(/must export App/);
  });

  it("when JS imports CSS", async () => {
    await expect(buildRepo(join(fixtures, "css-import"))).rejects.toThrow(/CSS imported from JS/);
  });
});

describe("this repo's own build", () => {
  let out: string;
  beforeAll(async () => {
    out = await buildRepo(repoRoot);
  }, 120_000);

  /** An entry and every chunk it imports, statically or dynamically: what loads with it. */
  function loaded(entry: string): string {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const code = readFileSync(join(out, file), "utf8");
      for (const m of code.matchAll(/(?:from |import\()"(\.\.?\/[^"]+\.mjs)"/g)) {
        visit(join(file, "..", m[1]).split("\\").join("/"));
      }
    };
    visit(entry);
    return [...seen].map((f) => readFileSync(join(out, f), "utf8")).join("\n");
  }

  it("matches os/descriptor.template.json: one entry per app, its entry and styles emitted", () => {
    type TemplateApp = { id: string; entry: string; styles: string[]; multiInstance: boolean };
    const template = JSON.parse(readFileSync(join(repoRoot, "os", "descriptor.template.json"), "utf8")) as {
      sharedKit: number;
      build: { install: string[]; command: string[]; output: string };
      apps: TemplateApp[];
    };
    const apps = discoverApps(repoRoot);
    expect(template.apps.map((a) => a.entry).sort()).toEqual(apps.map((a) => `${a.name}/app.mjs`).sort());
    for (const app of apps) {
      const entry = template.apps.find((a) => a.entry === `${app.name}/app.mjs`)!;
      expect(entry.id).toBe(`office-${app.name}`);
      expect(entry.multiInstance, `${entry.id} gives a second file its own window`).toBe(true);
      expect(entry.styles, entry.id).toEqual(appStylePaths(app));
      for (const file of [entry.entry, ...entry.styles]) {
        expect(existsSync(join(out, file)), file).toBe(true);
      }
    }
    // The build the OS runs is this one, writing where the descriptor says it does.
    expect(template.build).toEqual({
      install: ["npm", "ci"],
      command: ["npm", "run", "build:os"],
      output: "dist/os",
    });
    const outDir = osBuildConfig({ root: repoRoot }).build?.outDir ?? "";
    expect(relative(repoRoot, outDir).split("\\").join("/")).toBe(template.build.output);
    const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["build:os"]).toBe("vite build");
    // Built against the snapshot's kit version, which the desktop checks.
    expect(template.sharedKit).toBe(readKitSnapshot(vendorDir).sharedKitVersion);
  });

  it("runs the suite's server from source, and serves only pdf.js's three decoders as WebAssembly", () => {
    const template = JSON.parse(readFileSync(join(repoRoot, "os", "descriptor.template.json"), "utf8")) as {
      type: string;
      server: { command: string[]; install: string[]; portEnv: string; health: string };
      apps: { id: string; opens: string[] }[];
    };
    // A service whose server starts only when CAD asks for it, on a window's
    // first DWG; every other window opens as fast as a static suite's.
    // LibreDWG's wasm runs on the server, which Node starts from the build's
    // root with its types stripped; nothing of it is in dist/os.
    // PDF's decoders are the one WebAssembly the build ships.
    // After the build the OS installs the server's own dependencies again without the build tools, so the folder it
    // keeps holds only what the server runs on.
    expect(template.type).toBe("service");
    expect(template.server).toEqual({
      command: ["node", "server/src/server.ts"],
      install: ["npm", "ci", "--omit=dev", "--workspace=server"],
      portEnv: "PORT",
      health: "/health",
    });
    expect(existsSync(join(repoRoot, template.server.command[1]))).toBe(true);
    expect(files(out).filter((f) => f.endsWith(".wasm"))).toEqual([
      "pdfjs-wasm/jbig2.wasm",
      "pdfjs-wasm/openjpeg.wasm",
      "pdfjs-wasm/qcms_bg.wasm",
    ]);
    expect(template.apps.find((a) => a.id === "office-cad")?.opens).toEqual(["dxf", "dwg"]);
  });

  it("ships pdf.js's JPEG2000, JBIG2 and colour decoders with their licences, never its script engine", () => {
    const shipped = readdirSync(join(out, PDFJS_WASM_OUT_DIR)).sort();
    expect(shipped).toEqual([...PDFJS_WASM_FILES].sort());
    expect(shipped.some((f) => f.includes("quickjs"))).toBe(false);
    expect(files(out).filter((f) => f.includes("quickjs") || f.includes("nowasm"))).toEqual([]);
    // The bytes are the installed package's, not rebuilt or edited here.
    const source = pdfjsWasmSourceDir(repoRoot);
    for (const name of PDFJS_WASM_FILES) {
      expect(readFileSync(join(out, PDFJS_WASM_OUT_DIR, name))).toEqual(readFileSync(join(source, name)));
    }
    // The reader asks for the directory relative to the chunk it sits in.
    const pdf = loaded("pdf/app.mjs");
    expect(pdf).toMatch(/new URL\("\.", new URL\("[./]*pdfjs-wasm\/\w/);
  });

  it("ships the font of the text typed on a PDF as a file with its licence, and loads nothing of it with the window", () => {
    const source = join(repoRoot, "packages", "pdfcore-engine", "fonts");
    const assets = files(out).filter((f) => /^assets\/LiberationSans-/.test(f));
    expect(assets.map((f) => f.replace(/-[\w-]{8}\./, "."))).toEqual([
      "assets/LiberationSans-LICENSE.txt",
      "assets/LiberationSans-Regular.ttf",
    ]);
    const [licence, font] = assets;
    expect(readFileSync(join(out, font))).toEqual(readFileSync(join(source, "LiberationSans-Regular.ttf")));
    expect(readFileSync(join(out, licence))).toEqual(readFileSync(join(source, "LiberationSans-LICENSE.txt")));
    // A URL beside the chunk, not the bytes in it: the desktop's CSP takes no data: URL in a fetch.
    expect(loaded("pdf/app.mjs")).toContain(`new URL("../${font}", import.meta.url)`);
    // The font reader is a chunk that only a dynamic import reaches.
    const reader = files(out).filter((f) => /^chunks\/fontkit[\w.-]*\.mjs$/.test(f));
    expect(reader).toHaveLength(1);
    const name = reader[0].slice("chunks/".length);
    const users = files(out).filter((f) => f.endsWith(".mjs") && readFileSync(join(out, f), "utf8").includes(name));
    expect(users).toHaveLength(1);
    const code = readFileSync(join(out, users[0]), "utf8");
    expect(code).toContain(`import("./${name}")`);
    expect(code).not.toContain(`from "./${name}"`);
  });

  it("builds Docs with SuperDoc loaded on first open and SuperDoc's stylesheet beside it", () => {
    const entry = readFileSync(join(out, "docs", "app.mjs"), "utf8");
    const all = loaded("docs/app.mjs");
    expect(entry).toMatch(/export \{ \w+ as App \}/);
    // SuperDoc is its own chunk, imported dynamically: opening a window loads
    // Docs' UI, the editor arrives with the first document, as in the built-in.
    expect(entry).toMatch(/import\("\.\.\/chunks\/superdoc\.es-[\w-]+\.mjs"\)/);
    expect(entry).not.toMatch(/from "\.\.\/chunks\/superdoc/);
    expect(all).not.toMatch(BARE_SHARED_IMPORT);
    expect(all).not.toMatch(/\bprocess\.env\b/);
    expect(all).toMatch(/\w\("@imbatranim\/ui", "useOpenIntent"\)/);
    // Minified: sharedExport is a one-letter function, its arguments stay readable.
    expect(all).toMatch(/\w\("react\/jsx-runtime", "jsx"\)/);
    // SuperDoc's style.css, as the built-in loaded it, under the vendor rule.
    const [docs] = discoverApps(repoRoot).filter((a) => a.name === "docs");
    expect(appStylePaths(docs)).toEqual(["docs/app.css", "docs/superdoc.css"]);
    expect(readFileSync(join(out, "docs", "superdoc.css"))).toEqual(readFileSync(docs.vendorStyles[0].path));
    expect(docs.vendorStyles[0].path).toMatch(/@harbour-enterprises\/superdoc\/dist\/style\.css$/);
    const css = readFileSync(join(out, "docs", "app.css"), "utf8");
    expect(checkUtilitiesOnly(css)).toEqual([]);
    expect(css).not.toMatch(/--color-[\w-]+:/);
  });

  it("builds Sheets with its xlsx worker as a file and Univer's stylesheet beside it", () => {
    const entry = readFileSync(join(out, "sheets", "app.mjs"), "utf8");
    const all = loaded("sheets/app.mjs");
    expect(entry).toMatch(/export \{ \w+ as App \}/);
    expect(all).not.toMatch(BARE_SHARED_IMPORT);
    expect(all).not.toMatch(/\bprocess\.env\b/);
    // The OS's CSP refuses blob: workers: the worker is its own file, loaded
    // by a URL relative to the module, and ExcelJS lives only in it.
    const workers = files(out).filter((f) => /^workers\/xlsxWorker-[\w-]+\.mjs$/.test(f));
    expect(workers).toHaveLength(1);
    expect(all).toContain(`new URL("../${workers[0]}", import.meta.url)`);
    expect(all).not.toContain("exceljs");
    // Univer's formula engine runs in a second worker, also a file.
    const formula = files(out).filter((f) => /^workers\/formulaWorker-[\w-]+\.mjs$/.test(f));
    expect(formula).toHaveLength(1);
    expect(all).toContain(`new URL("../${formula[0]}", import.meta.url)`);
    // Univer's stylesheet, as the built-in loaded it, under the vendor rule,
    // without the one rule Sheets declares dropped.
    const [sheets] = discoverApps(repoRoot).filter((a) => a.name === "sheets");
    expect(appStylePaths(sheets)).toEqual(["sheets/app.css", "sheets/univer.css"]);
    const dropped = "*{scrollbar-color:initial;scrollbar-width:initial}";
    expect(sheets.vendorStyles[0].dropRules).toEqual([dropped]);
    const source = readFileSync(sheets.vendorStyles[0].path, "utf8");
    expect(source.split(dropped)).toHaveLength(2);
    expect(readFileSync(join(out, "sheets", "univer.css"), "utf8")).toBe(source.replace(dropped, ""));
    expect(checkUtilitiesOnly(readFileSync(join(out, "sheets", "app.css"), "utf8"))).toEqual([]);
  });
});
