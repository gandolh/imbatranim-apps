export type DiffLineKind = "context" | "add" | "del" | "meta";

export type DiffLine = {
  kind: DiffLineKind;
  text: string;
  oldNo: number | null;
  newNo: number | null;
};

export type Hunk = {
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
};

export type FileDiff = {
  path: string;
  oldPath: string;
  newPath: string;
  header: string[];
  hunks: Hunk[];
  binary: boolean;
};

const HUNK_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

function cleanPath(raw: string): string {
  const p = raw.trim().replace(/\t.*$/, "");
  if (p === "/dev/null") return "";
  return p.replace(/^[ab]\//, "");
}

function parseDiffGitLine(line: string): { a: string; b: string } | null {
  const rest = line.slice("diff --git ".length);
  if (rest.startsWith('"')) {
    const close = rest.indexOf('" ', 1);
    if (close !== -1) {
      const a = rest.slice(1, close);
      let b = rest.slice(close + 2);
      if (b.startsWith('"') && b.endsWith('"')) b = b.slice(1, -1);
      return { a, b };
    }
  }
  const simple = /^(\S+) (\S+)$/.exec(rest);
  if (simple) return { a: simple[1], b: simple[2] };
  if (rest.startsWith("a/")) {
    const p = rest.slice(2);
    if (p.length % 2 === 1) {
      const len = (p.length - 3) / 2;
      if (p[len] === " " && p.slice(len + 1, len + 3) === "b/") {
        const aPath = p.slice(0, len);
        const bPath = p.slice(len + 3);
        if (aPath === bPath) return { a: `a/${aPath}`, b: `b/${bPath}` };
      }
    }
  }
  return null;
}

export function parseDiff(text: string): FileDiff[] {
  if (!text.trim()) return [];
  const files: FileDiff[] = [];
  let file: FileDiff | null = null;
  let hunk: Hunk | null = null;
  let oldNo = 0;
  let newNo = 0;

  const pushHunk = () => {
    if (file && hunk) file.hunks.push(hunk);
    hunk = null;
  };
  const pushFile = () => {
    pushHunk();
    if (file) files.push(file);
    file = null;
  };

  for (const line of text.split("\n")) {
    if (line.startsWith("diff --git ")) {
      pushFile();
      file = { path: "", oldPath: "", newPath: "", header: [line], binary: false, hunks: [] };
      const pair = parseDiffGitLine(line);
      if (pair) {
        file.oldPath = cleanPath(pair.a);
        file.newPath = cleanPath(pair.b);
      }
      continue;
    }
    if (!file) {
      if (line.startsWith("--- ")) {
        file = { path: "", oldPath: "", newPath: "", header: [line], binary: false, hunks: [] };
        file.oldPath = cleanPath(line.slice(4));
        continue;
      }
      continue;
    }

    const match = HUNK_RE.exec(line);
    if (match) {
      pushHunk();
      const oldStart = Number(match[1]);
      const oldCount = match[2] === undefined ? 1 : Number(match[2]);
      const newStart = Number(match[3]);
      const newCount = match[4] === undefined ? 1 : Number(match[4]);
      hunk = { header: line, oldStart, oldCount, newStart, newCount, lines: [] };
      oldNo = oldStart;
      newNo = newStart;
      continue;
    }

    if (!hunk) {
      file.header.push(line);
      if (line.startsWith("--- ")) file.oldPath = cleanPath(line.slice(4));
      else if (line.startsWith("+++ ")) file.newPath = cleanPath(line.slice(4));
      else if (line.startsWith("Binary files ") || line.startsWith("GIT binary patch")) {
        file.binary = true;
      }
      continue;
    }

    if (line.startsWith("+")) {
      hunk.lines.push({ kind: "add", text: line.slice(1), oldNo: null, newNo: newNo++ });
    } else if (line.startsWith("-")) {
      hunk.lines.push({ kind: "del", text: line.slice(1), oldNo: oldNo++, newNo: null });
    } else if (line.startsWith("\\")) {
      hunk.lines.push({ kind: "meta", text: line, oldNo: null, newNo: null });
    } else if (line === "") {
      continue;
    } else if (line.startsWith(" ")) {
      hunk.lines.push({
        kind: "context",
        text: line.slice(1),
        oldNo: oldNo++,
        newNo: newNo++,
      });
    } else {
      pushHunk();
      file.header.push(line);
    }
  }
  pushFile();

  for (const f of files) {
    f.path = f.newPath || f.oldPath;
  }
  return files.filter((f) => f.path !== "" || f.hunks.length > 0);
}

function rawLine(line: DiffLine): string {
  if (line.kind === "meta") return line.text;
  const marker = line.kind === "add" ? "+" : line.kind === "del" ? "-" : " ";
  return `${marker}${line.text}`;
}

export function patchForHunk(file: FileDiff, hunk: Hunk): string {
  const oldCount = hunk.lines.filter((l) => l.kind === "del" || l.kind === "context").length;
  const newCount = hunk.lines.filter((l) => l.kind === "add" || l.kind === "context").length;
  const header = `@@ -${hunk.oldStart},${oldCount} +${hunk.newStart},${newCount} @@`;
  return [...file.header, header, ...hunk.lines.map(rawLine), ""].join("\n");
}

export type SideRow = {
  left: DiffLine | null;
  right: DiffLine | null;
  paired: boolean;
};

export function toSideBySide(hunk: Hunk): SideRow[] {
  const rows: SideRow[] = [];
  const lines = hunk.lines.filter((l) => l.kind !== "meta");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === "context") {
      rows.push({ left: line, right: line, paired: false });
      i += 1;
      continue;
    }
    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (i < lines.length && lines[i].kind === "del") dels.push(lines[i++]);
    while (i < lines.length && lines[i].kind === "add") adds.push(lines[i++]);
    const n = Math.max(dels.length, adds.length);
    for (let k = 0; k < n; k++) {
      const left = dels[k] ?? null;
      const right = adds[k] ?? null;
      rows.push({ left, right, paired: left !== null && right !== null });
    }
  }
  return rows;
}

export type WordPart = { text: string; changed: boolean };

function tokenize(line: string): string[] {
  return line.match(/(\s+|\w+|[^\s\w]+)/g) ?? [];
}

export function wordDiff(before: string, after: string): { left: WordPart[]; right: WordPart[] } {
  if (before === after) {
    return { left: [{ text: before, changed: false }], right: [{ text: after, changed: false }] };
  }
  const a = tokenize(before);
  const b = tokenize(after);

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;

  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) {
    end++;
  }

  const build = (tokens: string[]): WordPart[] => {
    const head = tokens.slice(0, start).join("");
    const middle = tokens.slice(start, tokens.length - end).join("");
    const tail = end === 0 ? "" : tokens.slice(tokens.length - end).join("");
    const parts: WordPart[] = [];
    if (head) parts.push({ text: head, changed: false });
    if (middle) parts.push({ text: middle, changed: true });
    if (tail) parts.push({ text: tail, changed: false });
    return parts.length > 0 ? parts : [{ text: "", changed: false }];
  };

  return { left: build(a), right: build(b) };
}

export function hunkStats(hunk: Hunk): { added: number; removed: number } {
  return {
    added: hunk.lines.filter((l) => l.kind === "add").length,
    removed: hunk.lines.filter((l) => l.kind === "del").length,
  };
}
