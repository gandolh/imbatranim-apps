import { MAX_NAME, MAX_TITLE } from "./store/bookmarkLimits";
import { MAX_URL_LENGTH } from "./store/bookmarkUrl";

export type ParsedLink = { title: string; url: string };

export type ParsedFolder = {
  name: string;
  links: ParsedLink[];
  folders: ParsedFolder[];
};

export type ParseResult = {
  folders: ParsedFolder[];
  looseLinks: ParsedLink[];
  skipped: number;
  shortened: number;
  flattened: number;
};

/**
 * How deep a folder tree may nest.
 *
 * Firefox's exports include machine-generated depth, and a hostile file could nest
 * thousands deep purely to blow a stack. Real trees are ~5 deep; 20 is generous and
 * the excess is flattened rather than dropped, so no bookmark is lost to the limit.
 */
export const MAX_DEPTH = 20;

function usableUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed.length > MAX_URL_LENGTH) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.hostname === "") return null;
  return trimmed;
}

/** Cuts to `max` characters ending in "…", never between the two halves of a surrogate pair. */
function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max - 1);
  return `${/[\uD800-\uDBFF]$/.test(head) ? head.slice(0, -1) : head}…`;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith("#")) {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

function encodeEntities(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function textOf(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, "")).trim();
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  if (match) return match[2] ?? match[3] ?? null;
  // Unquoted, which Safari has been known to emit for HREF.
  const bare = new RegExp(`${name}\\s*=\\s*([^\\s>]+)`, "i").exec(tag);
  return bare ? bare[1] : null;
}

const TOKENS =
  /<dl\b[^>]*>|<\/dl\s*>|<h3\b([^>]*)>([\s\S]*?)(?:<\/h3\s*>|(?=<dt\b)|(?=<\/?dl\b))|<a\b([^>]*)>([\s\S]*?)(?:<\/a\s*>|(?=<dt\b)|(?=<\/?dl\b))/gi;

type Frame = { folder: ParsedFolder; counts: boolean };

export function parseNetscape(html: string): ParseResult {
  const root: ParsedFolder = { name: "", links: [], folders: [] };
  const stack: Frame[] = [{ folder: root, counts: false }];
  let pending: ParsedFolder | null = null;
  let depth = 0;
  let skipped = 0;
  let shortened = 0;
  let flattened = 0;

  const fit = (text: string, max: number) => {
    const fitted = cut(text, max);
    if (fitted !== text) shortened += 1;
    return fitted;
  };

  const current = () => stack[stack.length - 1].folder;

  TOKENS.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKENS.exec(html)) !== null) {
    const text = match[0];

    if (/^<\/dl/i.test(text)) {
      // Never pop the root: a file with an extra `</DL>` (Safari adds one) must not
      // start attaching bookmarks above the tree.
      if (stack.length > 1) {
        if (stack[stack.length - 1].counts) depth -= 1;
        stack.pop();
      }
      continue;
    }

    if (/^<dl/i.test(text)) {
      if (pending === null) {
        stack.push({ folder: current(), counts: false });
      } else if (depth < MAX_DEPTH) {
        pending.name = fit(pending.name, MAX_NAME);
        current().folders.push(pending);
        stack.push({ folder: pending, counts: true });
        depth += 1;
      } else {
        flattened += 1;
        stack.push({ folder: current(), counts: false });
      }
      pending = null;
      continue;
    }

    if (/^<h3/i.test(text)) {
      pending = { name: textOf(match[2] ?? "") || "Untitled folder", links: [], folders: [] };
      continue;
    }

    const href = attr(match[3] ?? "", "href");
    const url = href === null ? null : usableUrl(decodeEntities(href));
    if (url === null) {
      skipped += 1;
      continue;
    }
    current().links.push({ title: fit(textOf(match[4] ?? "") || url, MAX_TITLE), url });
  }

  return { folders: root.folders, looseLinks: root.links, skipped, shortened, flattened };
}

export function describeImport(result: {
  folders: number;
  links: number;
  skipped: number;
  shortened: number;
  flattened: number;
}): string {
  const parts = [
    `${result.links} bookmark${result.links === 1 ? "" : "s"}`,
    `${result.folders} folder${result.folders === 1 ? "" : "s"}`,
  ];
  let text = `Imported ${parts.join(" in ")}.`;
  if (result.skipped > 0) {
    text += ` ${result.skipped} skipped (not a web address, or too long).`;
  }
  if (result.shortened > 0) {
    text += ` ${result.shortened} long name${result.shortened === 1 ? "" : "s"} shortened.`;
  }
  if (result.flattened > 0) {
    text += ` ${result.flattened} deeply nested folder${result.flattened === 1 ? "" : "s"} flattened.`;
  }
  return text;
}

export function toNetscape(folders: ParsedFolder[], looseLinks: ParsedLink[] = []): string {
  const out: string[] = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    "<!-- This is an automatically generated file.",
    "     It will be read and overwritten.",
    "     DO NOT EDIT! -->",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    "<TITLE>Bookmarks</TITLE>",
    "<H1>Bookmarks</H1>",
    "<DL><p>",
  ];

  const indent = (depth: number) => "    ".repeat(depth + 1);

  const writeLinks = (links: ParsedLink[], depth: number) => {
    for (const link of links) {
      out.push(`${indent(depth)}<DT><A HREF="${encodeEntities(link.url)}">${encodeEntities(link.title)}</A>`);
    }
  };

  const writeFolder = (folder: ParsedFolder, depth: number) => {
    out.push(`${indent(depth)}<DT><H3>${encodeEntities(folder.name)}</H3>`);
    out.push(`${indent(depth)}<DL><p>`);
    writeLinks(folder.links, depth + 1);
    for (const child of folder.folders) writeFolder(child, depth + 1);
    out.push(`${indent(depth)}</DL><p>`);
  };

  writeLinks(looseLinks, 0);
  for (const folder of folders) writeFolder(folder, 0);
  out.push("</DL><p>", "");
  return out.join("\n");
}
