import type { IWorkbookData, IWorksheetData } from "@univerjs/presets";
import { tagOf } from "./links";
import { absoluteName, movedRanges, placeRanges, readRange, type MovingRange } from "./movingRanges";
import type { Elements } from "./sheetElements";
import { quoted, renameInFormula, type RenamedSheets } from "./sheetNames";
import { attribute, escaped, type PrintedParts } from "./xlsxScan";

// A list of plain ranges moves with its rows. Any other text goes back as it stands, but for the names of sheets in it.
type Kept = { ranges: MovingRange[] } | { text: string; sheets: Record<string, string> };
type Break = { min?: string; max?: string; man?: string; pt?: string };
type FixedBreak = Break & { id: number };
type PrintedMarks = {
  printArea?: Kept;
  printTitles?: Kept;
  breaksPastShown?: { rows?: FixedBreak[]; columns?: FixedBreak[] };
};

const NAMES = [
  { key: "printArea", name: "_xlnm.Print_Area" },
  { key: "printTitles", name: "_xlnm.Print_Titles" },
] as const;
const BREAKS = [
  { element: "rowBreaks", lines: "rows", data: "rowData", count: "rowCount" },
  { element: "colBreaks", lines: "columns", data: "columnData", count: "columnCount" },
] as const;

const BETWEEN_COMMAS = /(?:'(?:[^']|'')*'|[^',])+/g;
const ON_A_SHEET = /^(?:'((?:[^']|'')+)'|([^'!]+))!([^!]+)$/;

function rangesOf(text: string, sheetName: string): MovingRange[] | undefined {
  const ranges = (text.match(BETWEEN_COMMAS) ?? []).map((part) => {
    const [, inQuotes, plain, address = ""] = ON_A_SHEET.exec(part) ?? [];
    const sheet = plain ?? inQuotes?.replace(/''/g, "'");
    return sheet?.toLowerCase() === sheetName.toLowerCase() ? readRange(address) : undefined;
  });
  return ranges.length > 0 && ranges.every((range) => range !== undefined) ? ranges : undefined;
}

type Lines = Record<number, { custom?: { breakAfter?: Break } | null }>;

function placeBreaks(sheet: Partial<IWorksheetData>, breaks: Elements): PrintedMarks["breaksPastShown"] {
  const past: Record<string, FixedBreak[]> = {};
  for (const { element, lines, data, count } of BREAKS) {
    for (const [tag] of (breaks[element] ?? "").matchAll(/<brk\s[^>]*>/g)) {
      const id = Number(attribute(tag, "id"));
      const [min, max, man, pt] = ["min", "max", "man", "pt"].map((name) => attribute(tag, name));
      const says: Break = { ...(min && { min }), ...(max && { max }), ...(man && { man }), ...(pt && { pt }) };
      if (!(id > 0)) continue;
      if (id > (sheet[count] ?? 0)) {
        (past[lines] ??= []).push({ ...says, id });
        continue;
      }
      const line = (((sheet[data] ??= {}) as Lines)[id - 1] ??= {});
      line.custom = { ...line.custom, breakAfter: says };
    }
  }
  return Object.keys(past).length > 0 ? past : undefined;
}

// What the file says of a sheet's printed cells, put on the rows and columns it names. `sheets` has each sheet's name by
// its id, for a text that names one.
export function placePrinted(
  sheet: Partial<IWorksheetData>,
  { names, breaks }: PrintedParts,
  sheets: Record<string, string>,
): void {
  const marks: PrintedMarks = {};
  for (const { key, name } of NAMES) {
    const text = names[name];
    if (!text) continue;
    const ranges = rangesOf(text, sheet.name ?? "");
    marks[key] = ranges ? { ranges: placeRanges(sheet, key, ranges) } : { text, sheets };
  }
  const breaksPastShown = placeBreaks(sheet, breaks);
  sheet.custom = { ...sheet.custom, ...marks, ...(breaksPastShown && { breaksPastShown }) };
}

const NO_SHEET = "\0";

// Undefined when the text names a sheet that is no longer there.
function textNow(text: string, sheets: Record<string, string>, savedNames: ReadonlyMap<string, string>) {
  const changed = new Map<string, string>();
  for (const [id, name] of Object.entries(sheets)) {
    const now = savedNames.get(id) ?? NO_SHEET;
    if (now !== name) changed.set(name.toLowerCase(), now);
  }
  const renamed = renameInFormula(text, changed satisfies RenamedSheets);
  return renamed.includes(NO_SHEET) ? undefined : renamed;
}

// Excel takes a name that stands twice for one sheet for damage, so all its ranges go into one.
export function printedNames(snapshot: IWorkbookData, ids: string[], names: string[]): Elements {
  const savedNames = new Map(ids.map((id, i) => [id, names[i]]));
  const defined = ids.flatMap((id, i) => {
    const sheet = snapshot.sheets[id];
    const marks: PrintedMarks = sheet.custom ?? {};
    return NAMES.flatMap(({ key, name }) => {
      const kept = marks[key];
      if (!kept) return [];
      const text =
        "text" in kept
          ? textNow(kept.text, kept.sheets, savedNames)
          : movedRanges(sheet, key, kept.ranges)
              .map((range) => `${quoted(names[i])}!${absoluteName(range)}`)
              .join(",");
      return text ? [`<definedName name="${name}" localSheetId="${i}">${escaped(text)}</definedName>`] : [];
    });
  });
  return defined.length > 0 ? { definedNames: `<definedNames>${defined.join("")}</definedNames>` } : {};
}

export function pageBreaks(sheet: Partial<IWorksheetData>): Elements {
  const { breaksPastShown = {} }: PrintedMarks = sheet.custom ?? {};
  const written = BREAKS.flatMap(({ element, lines, data }) => {
    const moved = Object.entries((sheet[data] ?? {}) as Lines).flatMap(([at, { custom }]): FixedBreak[] => {
      const says: Break | undefined = custom?.breakAfter;
      return says ? [{ ...says, id: Number(at) + 1 }] : [];
    });
    const breaks = [...moved, ...(breaksPastShown[lines] ?? [])].sort((a, b) => a.id - b.id);
    if (breaks.length === 0) return [];
    const manual = breaks.filter(({ man }) => man === "1" || man === "true").length;
    const tags = breaks.map(({ id, min, max, man, pt }) => tagOf("brk", { id: String(id), min, max, man, pt }));
    const counts = `count="${breaks.length}" manualBreakCount="${manual}"`;
    return [[element, `<${element} ${counts}>${tags.join("")}</${element}>`]];
  });
  return Object.fromEntries(written) as Elements;
}
