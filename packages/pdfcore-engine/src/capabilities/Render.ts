import type {
  PageViewport,
  RenderOptions,
  RenderResult,
  RenderTarget,
} from "../api/types.js";

export interface Render {
  pageCount(): Promise<number>;

  page(
    page: number,
    target: RenderTarget,
    opts?: RenderOptions,
  ): Promise<RenderResult>;

  viewport(page: number, opts?: RenderOptions): Promise<PageViewport>;

  dispose(): void;
}
