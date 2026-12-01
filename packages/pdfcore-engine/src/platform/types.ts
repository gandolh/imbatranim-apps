import type { Render } from "../capabilities/Render.js";
import type { PdfBytes } from "../api/types.js";

export interface Platform {
  readonly name: "node" | "browser";
  createRender(bytes: PdfBytes): Render;
}
