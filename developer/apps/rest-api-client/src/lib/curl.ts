import type { HeaderRow, HttpMethod } from "../types";

const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

export type ParsedForm = { name: string; value: string; filePath?: string };

export type ParsedCurl = {
  method: HttpMethod;
  url: string;
  headers: { name: string; value: string }[];
  body: string;
  form: ParsedForm[];
  ignored: string[];
};

function parseFormPart(raw: string): ParsedForm | null {
  const eq = raw.indexOf("=");
  if (eq < 0) return null;
  const name = raw.slice(0, eq);
  const value = raw.slice(eq + 1);
  if (value.startsWith("@") || value.startsWith("<")) {
    return { name, value: "", filePath: value.slice(1).split(";")[0] };
  }
  return { name, value };
}

export class CurlParseError extends Error {}

export function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let has = false;
  let quote: '"' | "'" | null = null;

  const push = () => {
    if (has) tokens.push(current);
    current = "";
    has = false;
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (quote === "'") {
      if (ch === "'") quote = null;
      else {
        current += ch;
        has = true;
      }
      continue;
    }

    if (quote === '"') {
      if (ch === '"') {
        quote = null;
      } else if (ch === "\\" && i + 1 < input.length) {
        const next = input[i + 1];
        if (next === "\n") {
          i += 1;
        } else if (next === '"' || next === "\\" || next === "$" || next === "`") {
          current += next;
          has = true;
          i += 1;
        } else {
          current += ch;
          has = true;
        }
      } else {
        current += ch;
        has = true;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      has = true;
      continue;
    }
    if (ch === "\\" && i + 1 < input.length) {
      if (input[i + 1] === "\n") {
        i += 1;
      } else {
        current += input[i + 1];
        has = true;
        i += 1;
      }
      continue;
    }
    if (ch === "^" && input[i + 1] === "\n") {
      i += 1;
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      push();
      continue;
    }
    current += ch;
    has = true;
  }
  if (quote !== null) throw new CurlParseError("That command has an unclosed quote");
  push();
  return tokens;
}

const VALUE_FLAGS_IGNORED = new Set([
  "--connect-timeout",
  "--max-time",
  "-m",
  "--retry",
  "--cacert",
  "--cert",
  "--key",
  "--proxy",
  "-x",
  "--resolve",
  "--limit-rate",
  "-w",
  "--write-out",
  "-o",
  "--output",
  "-A",
  "--user-agent",
  "-e",
  "--referer",
  "--cookie-jar",
  "-c",
]);

const BOOL_FLAGS_IGNORED = new Set([
  "-s",
  "--silent",
  "-S",
  "--show-error",
  "-v",
  "--verbose",
  "-k",
  "--insecure",
  "-L",
  "--location",
  "-i",
  "--include",
  "-f",
  "--fail",
  "--compressed",
  "-g",
  "--globoff",
  "--no-progress-meter",
]);

export function parseCurl(input: string): ParsedCurl {
  const tokens = tokenize(input.trim());
  if (tokens.length === 0) throw new CurlParseError("Nothing to import");
  let i = 0;
  if (tokens[i] === "$") i += 1;
  if (tokens[i] === "sudo") i += 1;
  if (tokens[i]?.toLowerCase() !== "curl") {
    throw new CurlParseError("That does not start with `curl`");
  }
  i += 1;

  let method: HttpMethod | null = null;
  let url = "";
  const headers: { name: string; value: string }[] = [];
  const dataParts: string[] = [];
  const formParts: string[] = [];
  const ignored: string[] = [];
  let forceGet = false;
  let jsonFlag = false;

  const valueOf = (flag: string, inline: string | null): string => {
    if (inline !== null) return inline;
    const next = tokens[++i];
    if (next === undefined) throw new CurlParseError(`${flag} needs a value`);
    return next;
  };

  for (; i < tokens.length; i++) {
    const token = tokens[i];
    const eq = token.startsWith("--") ? token.indexOf("=") : -1;
    const flag = eq > 0 ? token.slice(0, eq) : token;
    const inline = eq > 0 ? token.slice(eq + 1) : null;

    if (flag === "-X" || flag === "--request") {
      const raw = valueOf(flag, inline).toUpperCase();
      const found = METHODS.find((m) => m === raw);
      if (!found) throw new CurlParseError(`Unsupported method ${raw}`);
      method = found;
      continue;
    }
    if (flag === "-H" || flag === "--header") {
      const raw = valueOf(flag, inline);
      const colon = raw.indexOf(":");
      if (colon < 0) {
        ignored.push(raw);
        continue;
      }
      headers.push({ name: raw.slice(0, colon).trim(), value: raw.slice(colon + 1).trim() });
      continue;
    }
    if (
      flag === "-d" ||
      flag === "--data" ||
      flag === "--data-raw" ||
      flag === "--data-binary" ||
      flag === "--data-ascii" ||
      flag === "--data-urlencode"
    ) {
      dataParts.push(valueOf(flag, inline));
      continue;
    }
    if (flag === "--json") {
      dataParts.push(valueOf(flag, inline));
      jsonFlag = true;
      continue;
    }
    if (flag === "-F" || flag === "--form") {
      formParts.push(valueOf(flag, inline));
      continue;
    }
    if (flag === "-u" || flag === "--user") {
      const raw = valueOf(flag, inline);
      headers.push({ name: "Authorization", value: `Basic ${base64(raw)}` });
      continue;
    }
    if (flag === "-b" || flag === "--cookie") {
      headers.push({ name: "Cookie", value: valueOf(flag, inline) });
      continue;
    }
    if (flag === "-A" || flag === "--user-agent") {
      headers.push({ name: "User-Agent", value: valueOf(flag, inline) });
      continue;
    }
    if (flag === "-e" || flag === "--referer") {
      headers.push({ name: "Referer", value: valueOf(flag, inline) });
      continue;
    }
    if (flag === "-G" || flag === "--get") {
      forceGet = true;
      continue;
    }
    if (flag === "-I" || flag === "--head") {
      method = "HEAD";
      continue;
    }
    if (flag === "--url") {
      url = valueOf(flag, inline);
      continue;
    }
    if (VALUE_FLAGS_IGNORED.has(flag)) {
      const value = valueOf(flag, inline);
      ignored.push(`${flag} ${value}`);
      continue;
    }
    if (BOOL_FLAGS_IGNORED.has(flag)) {
      ignored.push(flag);
      continue;
    }
    if (token.startsWith("-")) {
      ignored.push(token);
      continue;
    }
    if (url === "") url = token;
    else ignored.push(token);
  }

  if (url === "") throw new CurlParseError("No URL in that command");

  let body = "";
  const form: ParsedForm[] = [];
  if (formParts.length > 0) {
    for (const raw of formParts) {
      const field = parseFormPart(raw);
      if (field) form.push(field);
      else ignored.push(`-F ${raw}`);
    }
  } else if (dataParts.length > 0) {
    body = dataParts.join("&");
    if (jsonFlag) {
      if (!headers.some((h) => h.name.toLowerCase() === "content-type")) {
        headers.push({ name: "Content-Type", value: "application/json" });
      }
      if (!headers.some((h) => h.name.toLowerCase() === "accept")) {
        headers.push({ name: "Accept", value: "application/json" });
      }
    }
  }

  if (method === null) method = dataParts.length > 0 || formParts.length > 0 ? "POST" : "GET";
  if (forceGet) {
    method = "GET";
    if (body) {
      url += (url.includes("?") ? "&" : "?") + body;
      body = "";
    }
  }

  return { method, url, headers, body, form, ignored };
}

function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function toCurl(input: { method: HttpMethod; url: string; headers: HeaderRow[]; body: string }): string {
  const lines: string[] = [`curl -X ${input.method} ${shellQuote(input.url)}`];
  for (const header of input.headers) {
    if (!header.enabled) continue;
    if (header.name.trim() === "") continue;
    lines.push(`  -H ${shellQuote(`${header.name.trim()}: ${header.value}`)}`);
  }
  if (input.body && input.method !== "GET" && input.method !== "HEAD") {
    lines.push(`  --data-raw ${shellQuote(input.body)}`);
  }
  return lines.join(" \\\n");
}

export function describeIgnored(ignored: string[]): string | null {
  if (ignored.length === 0) return null;
  const shown = ignored.slice(0, 3).join(", ");
  const more = ignored.length > 3 ? ` and ${ignored.length - 3} more` : "";
  return `Imported, but these parts were not carried over: ${shown}${more}.`;
}
