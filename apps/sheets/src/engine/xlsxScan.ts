import type { PaletteParts } from "./palette";

export type LossyFeature =
  | "charts"
  | "images"
  | "pivotTables"
  | "tables"
  | "macros"
  | "comments"
  | "conditionalFormatting"
  | "dataValidation"
  | "definedNames"
  | "autoFilter"
  | "hiddenUnusedRows"
  | "hyperlinks";

export type Severity = "content" | "view";

export const FEATURE_INFO: Record<LossyFeature, { label: string; severity: Severity }> = {
  charts: { label: "charts", severity: "content" },
  images: { label: "images", severity: "content" },
  pivotTables: { label: "pivot tables", severity: "content" },
  tables: { label: "table ranges", severity: "content" },
  macros: { label: "macros", severity: "content" },
  comments: { label: "comments", severity: "content" },
  conditionalFormatting: { label: "conditional formatting", severity: "content" },
  dataValidation: { label: "data validation", severity: "content" },
  definedNames: { label: "named ranges", severity: "content" },
  autoFilter: { label: "filters", severity: "view" },
  hiddenUnusedRows: { label: "hidden unused rows", severity: "view" },
  hyperlinks: { label: "hyperlinks", severity: "content" },
};

const REPORT_ORDER: LossyFeature[] = [
  "charts",
  "images",
  "pivotTables",
  "macros",
  "conditionalFormatting",
  "dataValidation",
  "comments",
  "definedNames",
  "tables",
  "hyperlinks",
  "autoFilter",
  "hiddenUnusedRows",
];

const PART_EVIDENCE: { feature: LossyFeature; test: (name: string) => boolean }[] = [
  { feature: "charts", test: (n) => n.startsWith("xl/charts/") },
  { feature: "images", test: (n) => n.startsWith("xl/media/") },
  {
    feature: "pivotTables",
    test: (n) => n.startsWith("xl/pivotTables/") || n.startsWith("xl/pivotCache/"),
  },
  { feature: "tables", test: (n) => n.startsWith("xl/tables/") },
  { feature: "macros", test: (n) => n.endsWith("vbaProject.bin") },
  {
    feature: "comments",
    test: (n) => /^xl\/(comments|threadedComments)/.test(n),
  },
];

const SHEET_EVIDENCE: { feature: LossyFeature; pattern: RegExp }[] = [
  { feature: "conditionalFormatting", pattern: /<conditionalFormatting[\s>]/ },
  { feature: "dataValidation", pattern: /<dataValidation[\s>]/ },
  { feature: "autoFilter", pattern: /<autoFilter[\s>]/ },
  { feature: "hiddenUnusedRows", pattern: /<sheetFormatPr\s[^>]*\bzeroHeight="(?:1|true)"/ },
];

const USER_DEFINED_NAME = /<definedName\s[^>]*name="(?!_xlnm\.)[^"]+"/;

export async function scanXlsx(bytes: ArrayBuffer): Promise<LossyFeature[]> {
  const { unzipSync, strFromU8 } = await import("fflate");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(bytes));
  } catch {
    return [];
  }
  return detect(files, strFromU8);
}

function detect(files: Record<string, Uint8Array>, strFromU8: (b: Uint8Array) => string): LossyFeature[] {
  const found = new Set<LossyFeature>();
  const names = Object.keys(files);

  for (const { feature, test } of PART_EVIDENCE) {
    if (names.some(test)) found.add(feature);
  }

  for (const name of names) {
    if (!/^xl\/worksheets\/sheet.*\.xml$/.test(name)) continue;
    const xml = strFromU8(files[name]);
    for (const { feature, pattern } of SHEET_EVIDENCE) {
      if (!found.has(feature) && pattern.test(xml)) found.add(feature);
    }
  }

  const workbookXml = files["xl/workbook.xml"];
  if (workbookXml && USER_DEFINED_NAME.test(strFromU8(workbookXml))) {
    found.add("definedNames");
  }

  return inReportOrder([...found]);
}

export function inReportOrder(found: LossyFeature[]): LossyFeature[] {
  return REPORT_ORDER.filter((feature) => found.includes(feature));
}

const STRIPPED_PREFIXES = ["xl/drawings/", "xl/charts/", "xl/media/", "xl/threadedComments/"];
const STRIPPED_PATTERN = /^xl\/comments/;

function isStripped(name: string): boolean {
  return STRIPPED_PREFIXES.some((p) => name.startsWith(p)) || STRIPPED_PATTERN.test(name);
}

function relTargetsStrippedPart(target: string): boolean {
  const t = target.replace(/^\/+/, "").replace(/^(\.\.\/)+/, "");
  return isStripped(t.startsWith("xl/") ? t : `xl/${t}`);
}

type ReadPart = (name: string) => string | undefined;

const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function numberedSign(entity: string, digits: string): string {
  const code = digits.startsWith("x") ? parseInt(digits.slice(1), 16) : Number(digits);
  return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

export function attribute(tag: string, name: string): string | undefined {
  const value = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  return value?.replace(/&(?:#(\d+|x[\da-fA-F]+)|(\w+));/g, (entity, digits: string | undefined, word: string) =>
    digits ? numberedSign(entity, digits) : (XML_ENTITIES[word] ?? entity),
  );
}

export function sheetParts(read: ReadPart): Map<string, string> {
  const targets = new Map<string | undefined, string>();
  for (const [tag] of (read("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<Relationship\s[^>]*>/g)) {
    const target = attribute(tag, "Target") ?? "";
    targets.set(attribute(tag, "Id"), `xl/${target.replace(/^\/xl\//, "")}`);
  }
  const parts = new Map<string, string>();
  for (const [tag] of (read("xl/workbook.xml") ?? "").matchAll(/<sheet\s[^>]*>/g)) {
    const name = attribute(tag, "name");
    const part = targets.get(attribute(tag, "r:id"));
    if (name && part) parts.set(name, part);
  }
  return parts;
}

// ExcelJS reads a sheet's default row height and drops the one attribute that says a person set it.
function sheetsWithOwnRowHeight(read: ReadPart): Set<string> {
  const chosen = /<sheetFormatPr\s[^>]*\bcustomHeight="(?:1|true)"/;
  return new Set([...sheetParts(read)].filter(([, part]) => chosen.test(read(part) ?? "")).map(([name]) => name));
}

// ExcelJS turns a cell with a link into one of a kind of its own, and drops the cell's formula.
const LINKS = /<hyperlinks\b[^>]*>[\s\S]*?<\/hyperlinks>/;

export type LinkParts = { hyperlinks: string; relationships: string };

export function relationshipsPart(part: string): string {
  return part.replace(/[^/]+$/, (file) => `_rels/${file}.rels`);
}

function sheetLinks(read: ReadPart): Map<string, LinkParts> {
  const links = new Map<string, LinkParts>();
  for (const [name, part] of sheetParts(read)) {
    const hyperlinks = LINKS.exec(read(part) ?? "")?.[0];
    if (hyperlinks) links.set(name, { hyperlinks, relationships: read(relationshipsPart(part)) ?? "" });
  }
  return links;
}

// A `cm` on a cell with an array formula is how Excel says that the array spills. ExcelJS drops it.
const CELL_WITH_METADATA = /<c(?=\s)[^>]*?\scm="[1-9]\d*"[^>]*>/g;

function spillingArrays(read: ReadPart): Map<string, Set<string>> {
  const arrays = new Map<string, Set<string>>();
  for (const [name, part] of sheetParts(read)) {
    const cells = [...(read(part) ?? "").matchAll(CELL_WITH_METADATA)].map(([tag]) => attribute(tag, "r") ?? "");
    if (cells.length > 0) arrays.set(name, new Set(cells));
  }
  return arrays;
}

export type InspectResult = {
  lossy: LossyFeature[];
  bytes: ArrayBuffer;
  stripped: string[];
  palette: PaletteParts;
  ownRowHeights: ReadonlySet<string>;
  links: ReadonlyMap<string, LinkParts>;
  spillingArrays: ReadonlyMap<string, ReadonlySet<string>>;
};

export async function inspectXlsx(bytes: ArrayBuffer): Promise<InspectResult> {
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import("fflate");

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(bytes));
  } catch {
    const nothing = { links: new Map(), spillingArrays: new Map() };
    return { lossy: [], bytes, stripped: [], palette: {}, ownRowHeights: new Set(), ...nothing };
  }

  const lossy = detect(files, strFromU8);
  const text: ReadPart = (name) => files[name] && strFromU8(files[name]);
  const palette = { theme: text("xl/theme/theme1.xml"), styles: text("xl/styles.xml") };
  const ownRowHeights = sheetsWithOwnRowHeight(text);
  const spilling = spillingArrays(text);
  const links = sheetLinks(text);
  const stripped = Object.keys(files).filter(isStripped);
  if (stripped.length === 0 && links.size === 0) {
    return { lossy, bytes, stripped: [], palette, ownRowHeights, links, spillingArrays: spilling };
  }

  const kept: Record<string, Uint8Array> = {};
  for (const [name, data] of Object.entries(files)) {
    if (isStripped(name)) continue;
    kept[name] = data;
  }

  for (const name of Object.keys(kept)) {
    if (!name.endsWith(".rels")) continue;
    const xml = strFromU8(kept[name]);
    const pruned = xml.replace(/<Relationship\b[^>]*\/>/g, (tag) => {
      const target = /\bTarget="([^"]*)"/.exec(tag)?.[1];
      return target && relTargetsStrippedPart(target) ? "" : tag;
    });
    if (pruned !== xml) kept[name] = strToU8(pruned);
  }

  for (const name of Object.keys(kept)) {
    if (!/^xl\/worksheets\/sheet.*\.xml$/.test(name)) continue;
    const xml = strFromU8(kept[name]);
    const pruned = xml.replace(/<(legacyDrawing|drawing|picture)\b[^>]*\/>/g, "").replace(LINKS, "");
    if (pruned !== xml) kept[name] = strToU8(pruned);
  }

  const ct = kept["[Content_Types].xml"];
  if (ct) {
    const xml = strFromU8(ct);
    const pruned = xml.replace(/<Override\b[^>]*\/>/g, (tag) => {
      const part = /\bPartName="([^"]*)"/.exec(tag)?.[1];
      return part && isStripped(part.replace(/^\/+/, "")) ? "" : tag;
    });
    if (pruned !== xml) kept["[Content_Types].xml"] = strToU8(pruned);
  }

  const repacked = zipSync(kept);
  return {
    lossy,
    bytes: repacked.buffer.slice(repacked.byteOffset, repacked.byteOffset + repacked.byteLength) as ArrayBuffer,
    stripped,
    palette,
    ownRowHeights,
    links,
    spillingArrays: spilling,
  };
}

export function lossyWarning(features: LossyFeature[]): string | null {
  if (features.length === 0) return null;
  const content = features.filter((f) => FEATURE_INFO[f].severity === "content");
  const view = features.filter((f) => FEATURE_INFO[f].severity === "view");
  const list = (fs: LossyFeature[]) => joinList(fs.map((f) => FEATURE_INFO[f].label));

  if (content.length === 0) {
    return `Saving will not preserve this workbook’s ${list(view)}.`;
  }
  const tail = view.length > 0 ? ` It will also lose ${list(view)}.` : "";
  return `This workbook contains ${list(content)}, which Sheets cannot save. Saving will write the cells and lose ${content.length === 1 ? "it" : "them"}.${tail}`;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
