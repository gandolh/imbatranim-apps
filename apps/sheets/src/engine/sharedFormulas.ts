import type { ICellData, IWorkbookData } from "@univerjs/presets";

export type MoveFormula = (formula: string, columns: number, rows: number) => string;

function cellName(row: number, column: number): string {
  let letters = "";
  for (let n = column + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return `${letters}${row + 1}`;
}

export class LostFormulaError extends Error {
  constructor(sheet: string, row: number, column: number) {
    super(
      `The formula in ${cellName(row, column)} of "${sheet}" could not be read, so the spreadsheet was not saved. Type it again and save.`,
    );
    this.name = "LostFormulaError";
  }
}

export function expandSharedFormulas(snapshot: IWorkbookData, move: MoveFormula): void {
  for (const sheet of Object.values(snapshot.sheets ?? {})) {
    const cells = Object.entries(sheet.cellData ?? {}).flatMap(([r, row]) =>
      Object.entries(row as Record<string, ICellData>)
        .filter(([, cell]) => cell?.si)
        .map(([c, cell]) => ({ row: Number(r), column: Number(c), cell })),
    );
    const firsts = new Map(cells.filter(({ cell }) => cell.f).map((first) => [first.cell.si, first]));
    for (const { row, column, cell } of cells) {
      if (cell.f) continue;
      const first = firsts.get(cell.si);
      if (!first?.cell.f) throw new LostFormulaError(sheet.name ?? "", row, column);
      cell.f = move(first.cell.f, column - first.column, row - first.row);
    }
  }
}
