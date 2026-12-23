import type {
  ICellData,
  IDocumentData,
  IParagraph,
  IStyleData,
  ITextRun,
  ITextStyle,
  IWorkbookData,
} from "@univerjs/presets";

const BOOLEAN_CELL = 3;

export type TextRun = { text: string; style?: ITextStyle };

function plainText(stream: string): string {
  return stream.replace(/\r\n?/g, "\n").replace(/(?![\n\t])\p{Cc}/gu, "");
}

export function textRuns(document: IDocumentData): TextRun[] {
  const stream = (document.body?.dataStream ?? "").replace(/\r\n$/, "");
  const runs: TextRun[] = [];
  const add = (from: number, to: number, style?: ITextStyle) => {
    const text = plainText(stream.slice(from, to));
    if (text) runs.push(style ? { text, style } : { text });
  };
  let at = 0;
  for (const { st, ed, ts } of document.body?.textRuns ?? []) {
    const from = Math.max(st, at);
    if (ed <= from) continue;
    add(at, from);
    add(from, ed, ts);
    at = ed;
  }
  add(at, stream.length);
  return runs;
}

export function toDocument(runs: TextRun[]): IDocumentData {
  const textRuns: ITextRun[] = [];
  let dataStream = "";
  for (const { text, style } of runs) {
    const st = dataStream.length;
    dataStream += text.replace(/\r\n?|\n/g, "\r");
    if (style && Object.keys(style).length > 0) textRuns.push({ st, ed: dataStream.length, ts: style });
  }
  dataStream += "\r\n";
  const paragraphs: IParagraph[] = [...dataStream.matchAll(/\r/g)].map(({ index }) => ({ startIndex: index }));
  return { id: "d", documentStyle: {}, body: { dataStream, textRuns, paragraphs } };
}

export function hasLines(text: string): boolean {
  return /[\r\n]/.test(text);
}

export function cellValue(cell: ICellData): ICellData["v"] {
  return cell.t === BOOLEAN_CELL && typeof cell.v === "number" ? cell.v !== 0 : cell.v;
}

export function univerValue(value: string | number | boolean): Pick<ICellData, "v" | "t"> {
  return typeof value === "boolean" ? { v: value ? 1 : 0, t: BOOLEAN_CELL } : { v: value };
}

export function resolveStyle(raw: ICellData["s"], styles: IWorkbookData["styles"] | undefined): IStyleData | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string") return (styles?.[raw] as IStyleData) ?? undefined;
  return raw;
}
