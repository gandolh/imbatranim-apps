import type { NamedDestination, OutlineNode } from "../api/types.js";

export interface Outline {
  tree(): Promise<OutlineNode[]>;

  destinations(): Promise<NamedDestination[]>;

  dispose(): void;
}
