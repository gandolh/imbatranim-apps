const OPENS = new Set(["xlsx", "xlsm", "csv"]);

const KNOWN: Record<string, string> = {
  xls: "Excel 97-2003 (.xls)",
  xlt: "Excel 97-2003 template (.xlt)",
  xlsb: "Excel binary workbook (.xlsb)",
  ods: "OpenDocument Spreadsheet (.ods)",
  ots: "OpenDocument template (.ots)",
  numbers: "Apple Numbers (.numbers)",
};

const OTHER_APPS: Record<string, string> = {
  docx: "Docs",
  doc: "Docs",
  pptx: "Slides",
  ppt: "Slides",
  pdf: "PDF",
  dxf: "CAD",
  txt: "Notepad",
  md: "Markdown Editor",
};

const READS = "Sheets reads .xlsx and .csv files.";

export function extensionOf(path: string): string {
  const base = path.split("/").pop() ?? path;
  const dot = base.lastIndexOf(".");
  return dot <= 0 ? "" : base.slice(dot + 1).toLowerCase();
}

export function unsupportedReason(path: string): string | null {
  const ext = extensionOf(path);
  if (OPENS.has(ext)) return null;
  const known = KNOWN[ext];
  if (known) return `${known} is not supported. ${READS}`;
  const other = OTHER_APPS[ext];
  if (other) return `.${ext} files open in ${other}. ${READS}`;
  if (!ext) return `This file has no extension. ${READS}`;
  return `.${ext} is not supported. ${READS}`;
}

const OLE2 = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

export function sniffReason(bytes: Uint8Array): string | null {
  if (OLE2.every((b, i) => bytes[i] === b)) {
    return "This file is a password-protected workbook or an Excel 97-2003 file named .xlsx. Sheets reads unprotected .xlsx files.";
  }
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return "This file is not a readable .xlsx package.";
  return null;
}
