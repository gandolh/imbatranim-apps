import type { Platform } from "./types.js";
import { PdfjsRender } from "../adapters/pdfjs/render.js";
import { ensureNodeWorker } from "../adapters/pdfjs/worker.node.js";

export const platform: Platform = {
  name: "node",
  createRender: (bytes) => {
    ensureNodeWorker();
    return new PdfjsRender(bytes);
  },
};
