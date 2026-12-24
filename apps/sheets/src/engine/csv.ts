import { format, isDateFormat } from "numfmt";
import type { ICellData, IWorkbookData, IWorksheetData } from "@univerjs/presets";
import { cellValue, hasLines, resolveStyle, textRuns, toDocument } from "./cellText";
import { sheetSize } from "./extent";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let i = 0;

  if (text.charCodeAt(0) === 0xfeff) i = 1;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      endField();
    } else if (ch === "\n") {
      endRow();
    } else if (ch === "\r") {
      if (text[i + 1] !== "\n") endRow();
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0 || quoted) endRow();
  return rows;
}

const NUMERIC = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

function coerce(value: string): string | number {
  if (value === "") return value;
  if (!NUMERIC.test(value)) return value;

  const unsigned = value.replace(/^[+-]/, "");
  if (/^0\d/.test(unsigned)) return value;
  const digits = unsigned.replace(/[.eE+-].*$/, "").replace(/^0+/, "");
  if (digits.length > 15) return value;

  const n = Number(value);
  return Number.isFinite(n) ? n : value;
}

function fieldToUniver(raw: string): ICellData {
  if (hasLines(raw)) return { p: toDocument([{ text: raw }]) };
  const v = coerce(raw);
  return String(v) === raw ? { v } : { v, custom: { written: raw } };
}

export function csvToUniver(text: string, sheetName = "Sheet1"): Partial<IWorkbookData> {
  const rows = parseCsv(text);
  const cellData: Record<number, Record<number, ICellData>> = {};
  let maxRow = 0;
  let maxCol = 0;

  rows.forEach((cols, r) => {
    cols.forEach((raw, c) => {
      if (raw === "") return;
      (cellData[r] ||= {})[c] = fieldToUniver(raw);
      if (r > maxRow) maxRow = r;
      if (c > maxCol) maxCol = c;
    });
  });

  const sheet: Partial<IWorksheetData> = {
    id: "sheet-1",
    name: sheetName,
    cellData,
    ...sheetSize(maxRow, maxCol),
  };
  return {
    id: "imbatranim-sheets",
    name: sheetName,
    sheetOrder: ["sheet-1"],
    sheets: { "sheet-1": sheet },
  };
}

function quote(value: string): string {
  if (!/[",\n\r]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function shownText(cell: ICellData | undefined, styles: IWorkbookData["styles"] | undefined): string {
  if (!cell) return "";
  if (cell.p && !cell.f) {
    return textRuns(cell.p)
      .map((run) => run.text)
      .join("");
  }
  const value = cellValue(cell);
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "string") return value;
  const pattern = resolveStyle(cell.s, styles)?.n?.pattern;
  if (pattern && isDateFormat(pattern)) return format(pattern, value);
  const written: unknown = cell.custom?.written;
  const untouched = !cell.f && typeof written === "string" && Number(written) === value;
  return untouched ? written : String(value);
}

export function univerToCsv(snapshot: IWorkbookData): string {
  const sheetId = snapshot.sheetOrder?.[0];
  const sheet = sheetId ? snapshot.sheets?.[sheetId] : undefined;
  const cellData = (sheet?.cellData ?? {}) as Record<number, Record<number, ICellData>>;

  const rowIndexes = Object.keys(cellData)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  if (rowIndexes.length === 0) return "";
  const lastRow = Math.max(...rowIndexes);

  let lastCol = 0;
  for (const r of rowIndexes) {
    for (const c of Object.keys(cellData[r]).map(Number)) {
      if (c > lastCol) lastCol = c;
    }
  }

  const lines: string[] = [];
  for (let r = 0; r <= lastRow; r++) {
    const row = cellData[r] ?? {};
    const cols: string[] = [];
    for (let c = 0; c <= lastCol; c++) {
      cols.push(quote(shownText(row[c], snapshot.styles)));
    }
    lines.push(cols.join(","));
  }
  return lines.join("\r\n") + "\r\n";
}
