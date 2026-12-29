import type { PaletteParts } from "./palette";
import { elementsIn, type Elements } from "./sheetElements";
import { renameInFormula, sheetNames, type RenamedSheets } from "./sheetNames";

export type LossyFeature =
  | "charts"
  | "sparklines"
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
  sparklines: { label: "sparklines", severity: "content" },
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
  "sparklines",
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
  // A sparklineGroup with an empty sparklines in it can stay behind when the last sparkline is gone.
  { feature: "sparklines", pattern: /<(?:[\w.-]+:)?sparkline[\s>]/ },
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

function unescaped(text: string): string {
  return text.replace(/&(?:#(\d+|x[\da-fA-F]+)|(\w+));/g, (entity, digits: string | undefined, word: string) =>
    digits ? numberedSign(entity, digits) : (XML_ENTITIES[word] ?? entity),
  );
}

export function attribute(tag: string, name: string): string | undefined {
  const value = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  return value === undefined ? undefined : unescaped(value);
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

export function escaped(text: string): string {
  return text.replace(/[&<>"'\t\n\r]/g, (sign) => ESCAPES[sign] ?? `&#${sign.charCodeAt(0)};`);
}

const SHEET_ENTRY = /<sheet\s(?:"[^"]*"|[^">])*>/g;

export function sheetParts(read: ReadPart): Map<string, string> {
  const targets = new Map<string | undefined, string>();
  for (const [tag] of (read("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<Relationship\s[^>]*>/g)) {
    const target = attribute(tag, "Target") ?? "";
    targets.set(attribute(tag, "Id"), `xl/${target.replace(/^\/xl\//, "")}`);
  }
  const parts = new Map<string, string>();
  for (const [tag] of (read("xl/workbook.xml") ?? "").matchAll(SHEET_ENTRY)) {
    const name = attribute(tag, "name");
    const part = targets.get(attribute(tag, "r:id"));
    if (name && part) parts.set(name, part);
  }
  return parts;
}

// ExcelJS refuses a workbook with a sheet name that Excel doesn't take, so each gets its new one before it is read.
function nameSheets(workbookXml: string): { xml: string; renamed: RenamedSheets } {
  const old = [...workbookXml.matchAll(SHEET_ENTRY)].map(([tag]) => attribute(tag, "name") ?? "");
  const { names, renamed } = sheetNames(old);
  let at = 0;
  const xml = workbookXml.replace(SHEET_ENTRY, (tag) => {
    const name = names[at];
    return name === old[at++] ? tag : tag.replace(/(\sname=)"[^"]*"/, (_all, start) => `${start}"${escaped(name)}"`);
  });
  return { xml, renamed };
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

// ExcelJS drops the mark that Excel puts on the row or column beside a closed group.
const CLOSED_BESIDE = /<(row|col)\s(?:[^>]*?\s)?collapsed="(?:1|true)"[^>]*>/g;

export type CollapsedMarks = { rows: ReadonlySet<number>; columns: ReadonlySet<number> };

function collapsedMarks(read: ReadPart): Map<string, CollapsedMarks> {
  const marks = new Map<string, CollapsedMarks>();
  for (const [name, part] of sheetParts(read)) {
    const rows = new Set<number>();
    const columns = new Set<number>();
    for (const [tag, kind] of (read(part) ?? "").matchAll(CLOSED_BESIDE)) {
      if (kind === "row") rows.add(Number(attribute(tag, "r")) - 1);
      const last = kind === "col" ? Number(attribute(tag, "max")) : 0;
      for (let column = Number(attribute(tag, "min")); column <= last; column++) columns.add(column - 1);
    }
    if (rows.size > 0 || columns.size > 0) marks.set(name, { rows, columns });
  }
  return marks;
}

const FOR_PAPER = ["printOptions", "pageMargins", "pageSetup", "headerFooter"];
// What ExcelJS writes for every sheet, and Excel for most of them. Such a sheet needs nothing kept.
const USUAL_PAPER: ReadonlySet<string> = new Set([
  '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>',
  '<pageSetup orientation="portrait" horizontalDpi="4294967295" verticalDpi="4294967295" scale="100" fitToWidth="1" fitToHeight="1"/>',
]);
const FITS_PAGES = /<pageSetUpPr\s[^>]*\bfitToPage="(?:1|true)"/;

export type SetForPaper = { paper?: Elements; fitToPage?: true };

function setForPaper(read: ReadPart): Map<string, SetForPaper> {
  const sheets = new Map<string, SetForPaper>();
  for (const [name, part] of sheetParts(read)) {
    const xml = read(part) ?? "";
    const own = Object.entries(elementsIn(xml, FOR_PAPER)).filter(([, element]) => !USUAL_PAPER.has(element));
    const paper = Object.fromEntries(own);
    const says = { ...(Object.keys(paper).length > 0 && { paper }), ...(FITS_PAGES.test(xml) && { fitToPage: true }) };
    if (Object.keys(says).length > 0) sheets.set(name, says as SetForPaper);
  }
  return sheets;
}

const LOCKS = ["sheetProtection", "protectedRanges"];

function sheetLocks(read: ReadPart): Map<string, Elements> {
  const locks = new Map<string, Elements>();
  for (const [name, part] of sheetParts(read)) {
    const lock = elementsIn(read(part) ?? "", LOCKS);
    if (Object.keys(lock).length > 0) locks.set(name, lock);
  }
  return locks;
}

// openpyxl writes an empty one into every workbook.
function workbookLock(read: ReadPart): string | undefined {
  const { workbookProtection: lock = "" } = elementsIn(read("xl/workbook.xml") ?? "", ["workbookProtection"]);
  return lock.includes("=") ? lock : undefined;
}

// ExcelJS knows "0" and "1" only, and would close the open cells of a file from LibreOffice, which writes the words.
function lockInDigits(stylesXml: string): string {
  return stylesXml.replace(/<protection\s[^>]*>/g, (tag) =>
    tag.replace('locked="false"', 'locked="0"').replace('hidden="true"', 'hidden="1"'),
  );
}

// ExcelJS knows only the digits here too. A word that it reads right anyway stays: LibreOffice writes the words on
// every sheet, and each of its files would be packed again on opening.
function viewInDigits(sheetXml: string): string {
  return sheetXml.replace(/<sheetView\s[^>]*>/g, (tag) =>
    tag
      .replace(/(\s(?:showGridLines|showRowColHeaders|showRuler)=)"false"/g, '$1"0"')
      .replace('rightToLeft="true"', 'rightToLeft="1"'),
  );
}

const PRINT_NAME = /<definedName\s((?:"[^"]*"|[^">])*)>([^<]*)<\/definedName>/g;

// The texts of a sheet's `_xlnm.Print_Area` and `_xlnm.Print_Titles`, by those names, and its page breaks.
export type PrintedParts = { names: Readonly<Record<string, string>>; breaks: Elements };

function printedParts(read: ReadPart, renamed: RenamedSheets): Map<string, PrintedParts> {
  const printed = new Map<string, PrintedParts>();
  const workbookXml = read("xl/workbook.xml") ?? "";
  const named: Record<string, string>[] = [];
  for (const [tag, , text] of workbookXml.matchAll(PRINT_NAME)) {
    const name = attribute(tag, "name");
    if (!name?.startsWith("_xlnm.Print_")) continue;
    const sheet = Number(attribute(tag, "localSheetId") ?? NaN);
    const names = (named[sheet] ??= {});
    // ExcelJS writes an area of two parts as the same name twice.
    names[name] = [names[name], renameInFormula(unescaped(text), renamed)].filter(Boolean).join(",");
  }
  const order = [...workbookXml.matchAll(SHEET_ENTRY)].map(([tag]) => attribute(tag, "name"));
  for (const [name, part] of sheetParts(read)) {
    const names = named[order.indexOf(name)] ?? {};
    const breaks = elementsIn(read(part) ?? "", ["rowBreaks", "colBreaks"]);
    if (Object.keys({ ...names, ...breaks }).length > 0) printed.set(name, { names, breaks });
  }
  return printed;
}

export type InspectResult = {
  lossy: LossyFeature[];
  bytes: ArrayBuffer;
  stripped: string[];
  palette: PaletteParts;
  ownRowHeights: ReadonlySet<string>;
  links: ReadonlyMap<string, LinkParts>;
  spillingArrays: ReadonlyMap<string, ReadonlySet<string>>;
  renamedSheets: RenamedSheets;
  collapsed: ReadonlyMap<string, CollapsedMarks>;
  forPaper: ReadonlyMap<string, SetForPaper>;
  printed: ReadonlyMap<string, PrintedParts>;
  locks: ReadonlyMap<string, Elements>;
  workbookLock?: string;
};

export async function inspectXlsx(bytes: ArrayBuffer): Promise<InspectResult> {
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import("fflate");

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(bytes));
  } catch {
    const nothing = { links: new Map(), spillingArrays: new Map(), renamedSheets: new Map(), collapsed: new Map() };
    const none = { ownRowHeights: new Set<string>(), forPaper: new Map(), printed: new Map(), locks: new Map() };
    return { lossy: [], bytes, stripped: [], palette: {}, ...none, ...nothing };
  }

  const lossy = detect(files, strFromU8);
  const text: ReadPart = (name) => files[name] && strFromU8(files[name]);
  const workbookXml = text("xl/workbook.xml") ?? "";
  const { xml: namedXml, renamed: renamedSheets } = nameSheets(workbookXml);
  const isNamedAnew = namedXml !== workbookXml;
  if (isNamedAnew) files["xl/workbook.xml"] = strToU8(namedXml);
  const stylesXml = text("xl/styles.xml") ?? "";
  const readableStyles = lockInDigits(stylesXml);
  let isRewritten = isNamedAnew || readableStyles !== stylesXml;
  if (readableStyles !== stylesXml) files["xl/styles.xml"] = strToU8(readableStyles);
  for (const part of sheetParts(text).values()) {
    const sheetXml = text(part) ?? "";
    const readableSheet = viewInDigits(sheetXml);
    if (readableSheet === sheetXml) continue;
    files[part] = strToU8(readableSheet);
    isRewritten = true;
  }
  const palette = { theme: text("xl/theme/theme1.xml"), styles: text("xl/styles.xml") };
  const ownRowHeights = sheetsWithOwnRowHeight(text);
  const spilling = spillingArrays(text);
  const links = sheetLinks(text);
  const collapsed = collapsedMarks(text);
  const forPaper = setForPaper(text);
  const printed = printedParts(text, renamedSheets);
  const locks = { locks: sheetLocks(text), workbookLock: workbookLock(text) };
  const stripped = Object.keys(files).filter(isStripped);
  const read = {
    palette,
    ownRowHeights,
    links,
    spillingArrays: spilling,
    renamedSheets,
    collapsed,
    forPaper,
    printed,
    ...locks,
  };
  if (stripped.length === 0 && links.size === 0 && !isRewritten) return { lossy, bytes, stripped: [], ...read };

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
    ...read,
  };
}

function isPlural(feature: LossyFeature): boolean {
  return feature !== "conditionalFormatting" && feature !== "dataValidation";
}

export function lossyWarning(features: LossyFeature[]): string | null {
  if (features.length === 0) return null;
  const content = features.filter((f) => FEATURE_INFO[f].severity === "content");
  const view = features.filter((f) => FEATURE_INFO[f].severity === "view");
  const list = (fs: LossyFeature[]) => joinList(fs.map((f) => FEATURE_INFO[f].label));

  if (content.length === 0) {
    return `Saving will not preserve this workbook’s ${list(view)}.`;
  }
  const lost = content.length > 1 || isPlural(content[0]) ? "them" : "it";
  const tail = view.length > 0 ? ` It will also lose ${list(view)}.` : "";
  return `This workbook contains ${list(content)}, which Sheets cannot save. Saving will write the cells and lose ${lost}.${tail}`;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
