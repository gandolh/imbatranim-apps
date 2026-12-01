import type {
  TextExtractOptions,
  TextHit,
  TextItem,
  TextSearchOptions,
} from "../api/types.js";

export interface Text {
  extract(opts?: TextExtractOptions): Promise<TextItem[]>;

  plain(opts?: TextExtractOptions): Promise<string>;

  search(query: string, opts?: TextSearchOptions): Promise<TextHit[]>;

  dispose(): void;
}
