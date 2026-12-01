import type { Platform } from "./types.js";
import { PdfjsRender } from "../adapters/pdfjs/render.js";
import { ensureBrowserWorker } from "../adapters/pdfjs/worker.browser.js";

export const platform: Platform = {
  name: "browser",
  createRender: (bytes) => {
    ensureBrowserWorker();
    return new PdfjsRender(bytes);
  },
};
