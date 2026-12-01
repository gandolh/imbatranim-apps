const KNOWN_WORD_FORMATS: Record<string, string> = {
  doc: "Word 97-2003 (.doc)",
  dot: "Word 97-2003 template (.dot)",
  odt: "OpenDocument Text (.odt)",
  ott: "OpenDocument template (.ott)",
  rtf: "Rich Text Format (.rtf)",
  pages: "Apple Pages (.pages)",
  wpd: "WordPerfect (.wpd)",
};

const OTHER_APPS: Record<string, string> = {
  txt: "Notepad",
  log: "Notepad",
  md: "Markdown Editor",
  markdown: "Markdown Editor",
  pdf: "PDF",
  xlsx: "Sheets",
  xls: "Sheets",
  csv: "Sheets",
  pptx: "Slides",
  ppt: "Slides",
};

export function extensionOf(path: string): string {
  const base = path.split("/").pop() ?? path;
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function unsupportedReason(path: string): string | null {
  const ext = extensionOf(path);
  if (ext === "docx") return null;

  const known = KNOWN_WORD_FORMATS[ext];
  if (known) return `${known} is not supported. Docs reads .docx files.`;

  const other = OTHER_APPS[ext];
  if (other) return `.${ext} files open in ${other}. Docs reads .docx files.`;

  if (!ext) return "This file has no extension. Docs reads .docx files.";
  return `.${ext} is not supported. Docs reads .docx files.`;
}
