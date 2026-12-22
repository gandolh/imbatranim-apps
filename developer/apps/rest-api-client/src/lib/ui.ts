import type { HeaderRow, HttpMethod } from "../types";

export const METHOD_OPTIONS: { value: HttpMethod; label: HttpMethod }[] = [
  { value: "GET", label: "GET" },
  { value: "POST", label: "POST" },
  { value: "PUT", label: "PUT" },
  { value: "PATCH", label: "PATCH" },
  { value: "DELETE", label: "DELETE" },
  { value: "HEAD", label: "HEAD" },
  { value: "OPTIONS", label: "OPTIONS" },
];

export function newId(): string {
  return crypto.randomUUID();
}

export function emptyHeaderRow(): HeaderRow {
  return { id: newId(), name: "", value: "", enabled: true };
}

export function statusToken(status: number): string {
  if (status >= 200 && status < 300) return "text-primary";
  if (status >= 300 && status < 400) return "text-secondary";
  return "text-error";
}
