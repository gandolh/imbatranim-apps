import type {
  CreateDocOptions,
  DrawTextOptions,
  PageSize,
} from "../api/types.js";

export interface Generate {
  createDoc(opts?: CreateDocOptions): void;

  addPage(size?: PageSize): number;

  drawText(text: string, opts: DrawTextOptions): void;
}
