import type { Platform } from "./types.js";
import { UnsupportedPlatform } from "../api/errors.js";

let current: Platform | undefined;

export function registerPlatform(platform: Platform): void {
  current = platform;
}

export function getPlatform(): Platform | undefined {
  return current;
}

export function requirePlatform(what: string): Platform {
  if (!current) {
    throw new UnsupportedPlatform(
      what,
      "no platform bound; import from '@pdfcore/engine/browser' or " +
        "'@pdfcore/engine/node', or pass a platform to PdfDoc.load()",
    );
  }
  return current;
}
