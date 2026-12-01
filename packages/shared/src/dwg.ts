export const DWG_TO_DXF_PATH = "/dwg-to-dxf";

export const MAX_DWG_BYTES = 50 * 1024 * 1024;

export const CONVERT_TIMEOUT_MS = 60_000;

export type DwgFailureKind = "too-large" | "not-dwg" | "unreadable" | "timeout" | "busy" | "failed";

export type DwgFailure = { error: DwgFailureKind; version?: string };

const RELEASES: Record<string, string> = {
  "AC1.2": "R1.2",
  "AC1.40": "R1.4",
  "AC1.50": "R2.0",
  "AC2.10": "R2.10",
  AC1001: "R2.5",
  AC1002: "R2.6",
  AC1003: "R9",
  AC1004: "R10",
  AC1006: "R11",
  AC1009: "R12",
  AC1012: "R13",
  AC1014: "R14",
  AC1015: "AutoCAD 2000",
  AC1018: "AutoCAD 2004",
  AC1021: "AutoCAD 2007",
  AC1024: "AutoCAD 2010",
  AC1027: "AutoCAD 2013",
  AC1032: "AutoCAD 2018",
};

export function dwgVersion(bytes: Uint8Array): string | null {
  const head = String.fromCharCode(...bytes.subarray(0, 6));
  if (!/^AC\d/.test(head)) return null;
  return head.replace(/[^A-Z0-9.]+$/, "");
}

export function dwgRelease(version: string): string {
  return RELEASES[version] ?? version;
}
