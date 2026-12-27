import type ExcelJS from "exceljs";
import type { ICellData, IWorksheetData } from "@univerjs/presets";
import type { Rows } from "./arrays";
import { asInFile } from "./cellLook";
import { parseRange } from "./extent";
import { lineStyle, type StyleOf } from "./sheetLayout";
import { attribute, sheetParts } from "./xlsxScan";

type At = { row: number; column: number };

const CELL_WITHOUT_VALUE = /<c(?=[\s/>])[^>]*(?:\/>|><\/c>)/g;

function hasStyledLine({ rowData, columnData }: Partial<IWorksheetData>): boolean {
  return [rowData, columnData].some((lines) => Object.values(lines ?? {}).some((line) => line?.custom?.style));
}

// ExcelJS drops a cell with neither a value nor a style. In a styled row or column the file has it so that it is plain.
async function emptyPlainCells(file: ArrayBuffer): Promise<(sheet: string) => At[]> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(file));
  const read = (name: string) => files[name] && strFromU8(files[name]);
  const parts = sheetParts(read);
  return (sheet) =>
    [...(read(parts.get(sheet) ?? "") ?? "").matchAll(CELL_WITHOUT_VALUE)].flatMap(([tag]) => {
      const at = Number(attribute(tag, "s") ?? 0) === 0 ? parseRange(attribute(tag, "r") ?? "") : null;
      return at ? [{ row: at.startRow, column: at.startColumn }] : [];
    });
}

function cellsOf(ws: ExcelJS.Worksheet, styleOf: StyleOf, sheet: Partial<IWorksheetData>): At[] {
  const cells: At[] = [];
  for (let row = 0; row < ws.rowCount; row++) {
    const { cellCount = 0 } = ws.findRow(row + 1) ?? {};
    for (let column = 0; column < cellCount; column++) {
      const cell = ws.findRow(row + 1)?.findCell(column + 1);
      if (!cell) continue;
      // A merge's cells that the file doesn't have are made by ExcelJS, in the look of their row or column.
      const isMade =
        cell.isMerged &&
        cell.master !== cell &&
        JSON.stringify(styleOf(cell)) === JSON.stringify(lineStyle(sheet, row, column));
      if (!isMade) cells.push({ row, column });
    }
  }
  return cells;
}

// A cell typed later takes the look of its styled row or column, so those that the file has are marked.
export async function markCellsOfStyledLines(
  file: ArrayBuffer,
  sheets: Iterable<[ExcelJS.Worksheet, Partial<IWorksheetData>]>,
  styleOf: StyleOf,
): Promise<void> {
  const styled = [...sheets].filter(([, sheet]) => hasStyledLine(sheet));
  if (styled.length === 0) return;
  const emptyPlain = await emptyPlainCells(file);
  for (const [ws, sheet] of styled) {
    const { rowCount = 0, columnCount = 0 } = sheet;
    const cells = sheet.cellData as Rows<ICellData>;
    for (const { row, column } of [...cellsOf(ws, styleOf, sheet), ...emptyPlain(ws.name)]) {
      if (row >= rowCount || column >= columnCount || !lineStyle(sheet, row, column)) continue;
      const cell = ((cells[row] ??= {})[column] ??= {});
      cell.s = asInFile(cell.s);
    }
  }
}
