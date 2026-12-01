import type { FormField } from "../types";

export function newBoundary(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return `----ImbatranimFormBoundary${hex}`;
}

/** Escape a name for a `Content-Disposition` parameter, per RFC 6266's practice. */
function quoteName(name: string): string {
  return name.replace(/["\r\n]/g, (ch) => (ch === '"' ? "%22" : ch === "\r" ? "%0D" : "%0A"));
}

const encoder = new TextEncoder();

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
}

export type MultipartPart = {
  name: string;
  value?: string;
  bytes?: Uint8Array;
  fileName?: string;
  contentType?: string;
};

export function buildMultipart(parts: MultipartPart[]): {
  bytes: Uint8Array;
  contentType: string;
} {
  const boundary = newBoundary();
  const chunks: Uint8Array[] = [];
  for (const part of parts) {
    const disposition =
      part.bytes !== undefined
        ? `form-data; name="${quoteName(part.name)}"; filename="${quoteName(part.fileName ?? "file")}"`
        : `form-data; name="${quoteName(part.name)}"`;
    const type = part.bytes !== undefined ? `\r\nContent-Type: ${part.contentType ?? "application/octet-stream"}` : "";
    chunks.push(encoder.encode(`--${boundary}\r\nContent-Disposition: ${disposition}${type}\r\n\r\n`));
    chunks.push(part.bytes ?? encoder.encode(part.value ?? ""));
    chunks.push(encoder.encode("\r\n"));
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));
  return {
    bytes: concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

export function bytesToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function activeFields(fields: FormField[]): FormField[] {
  return fields.filter((f) => f.enabled && f.name.trim() !== "");
}

export function contentTypeFor(path: string): string {
  const ext = path.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    json: "application/json",
    txt: "text/plain",
    csv: "text/csv",
    xml: "application/xml",
    html: "text/html",
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
    zip: "application/zip",
  };
  return map[ext] ?? "application/octet-stream";
}
