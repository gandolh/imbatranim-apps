import { GlobalWorkerOptions } from "pdfjs-dist";
import { installMapGetOrInsert } from "./mapGetOrInsert.js";

export function configureWorker(src: string): void {
  GlobalWorkerOptions.workerSrc = src;
}

export function ensureBrowserWorker(): void {
  installMapGetOrInsert();
}
