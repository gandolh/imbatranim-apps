import type { Seg } from "../geom/seg";
import type { Vec } from "../geom/vec";
import type { Bounds } from "../model/geometry";
import type { CadDocument } from "../model/document";
import type { Entity } from "../model/types";

export type Keyword = { name: string; alias: string };

export const kw = (name: string, alias?: string): Keyword => ({
  name,
  alias: alias ?? (name.replace(/[^A-Z]/g, "") || name.charAt(0).toUpperCase()),
});

export type Preview = { entities?: Entity[]; segs?: Seg[] };

type PromptBase = {
  message: string;
  keywords?: Keyword[];
  allowNone?: boolean;
};

export type Prompt =
  | (PromptBase & {
      kind: "point";
      base?: Vec;
      noRubber?: boolean;
      preview?: (p: Vec) => Preview;
      acceptFactor?: boolean;
    })
  | (PromptBase & {
      kind: "distance" | "angle" | "number";
      base?: Vec;
      default?: number;
      preview?: (p: Vec) => Preview;
    })
  | (PromptBase & { kind: "select" })
  | (PromptBase & {
      kind: "entity";
      filter?: (e: Entity) => string | null;
      prefer?: (e: Entity, at: Vec) => number;
    })
  | (PromptBase & { kind: "text"; default?: string })
  | (PromptBase & { kind: "keyword"; keywords: Keyword[]; default?: string })
  | (PromptBase & { kind: "pan" });

export type Answer =
  | { kind: "point"; p: Vec }
  | { kind: "number"; value: number }
  | { kind: "keyword"; name: string }
  | { kind: "entity"; handle: string; at: Vec }
  | { kind: "selection"; handles: string[] }
  | { kind: "text"; value: string }
  | { kind: "none" };

export type CommandGen = Generator<Prompt, void, Answer>;

export type CommandSettings = {
  offsetDistance: number;
  filletRadius: number;
  textHeight: number;
  circleRadius: number;
};

export interface CommandContext {
  readonly doc: CadDocument;
  readonly settings: CommandSettings;
  takeSelection(): string[] | null;
  message(text: string): void;
  segsOf(e: Entity): Seg[];
  entitiesIn(box: Bounds): Entity[];
  zoomExtents(): void;
  zoomWindow(a: Vec, b: Vec): void;
  zoomBy(factor: number): void;
  zoomPrevious(): boolean;
  openLayerDialog(): void;
  undo(count: number): number;
  redo(): boolean;
}

export type CommandFn = (ctx: CommandContext) => CommandGen;

export type CommandDef = {
  name: string;
  aliases: string[];
  label: string;
  run: CommandFn;
};
