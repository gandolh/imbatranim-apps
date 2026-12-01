import type { Vec } from "../geom/vec";

export const BYLAYER = 256;
export const BYBLOCK = 0;

export type EntityProps = {
  handle: string;
  layer: string;
  color: number;
  rgb?: number;
  linetype: string;
  linetypeScale?: number;
  lineweight?: number;
  xdata?: Tag[];
};

export type PolyVertex = { x: number; y: number; bulge: number };

export type LineEntity = EntityProps & { kind: "line"; a: Vec; b: Vec };
export type CircleEntity = EntityProps & { kind: "circle"; c: Vec; r: number };
export type ArcEntity = EntityProps & { kind: "arc"; c: Vec; r: number; start: number; end: number };
export type PolylineEntity = EntityProps & {
  kind: "polyline";
  vertices: PolyVertex[];
  closed: boolean;
  width: number;
};
export type TextEntity = EntityProps & {
  kind: "text";
  position: Vec;
  height: number;
  rotation: number;
  value: string;
  style: string;
  halign: number;
  valign: number;
  alignPoint?: Vec;
  widthFactor: number;
};
export type MTextEntity = EntityProps & {
  kind: "mtext";
  position: Vec;
  height: number;
  width: number;
  attachment: number;
  rotation: number;
  value: string;
  style: string;
};
export type InsertEntity = EntityProps & {
  kind: "insert";
  block: string;
  position: Vec;
  sx: number;
  sy: number;
  rotation: number;
  attribs: AttribText[];
};
export type AttribText = TextEntity & { tag: string; hidden: boolean };
export type EllipseEntity = EntityProps & {
  kind: "ellipse";
  c: Vec;
  major: Vec;
  ratio: number;
  start: number;
  end: number;
};
export type PointEntity = EntityProps & { kind: "point"; p: Vec };

export type Tag = readonly [code: number, value: string];

export type PreviewPrim =
  { kind: "poly"; pts: Vec[]; closed: boolean; fill?: boolean } | { kind: "block"; block: string };

export type ForeignEntity = EntityProps & {
  kind: "foreign";
  type: string;
  tags: Tag[];
  preview: PreviewPrim[];
  paperSpace: boolean;
};

export type Entity =
  | LineEntity
  | CircleEntity
  | ArcEntity
  | PolylineEntity
  | TextEntity
  | MTextEntity
  | InsertEntity
  | EllipseEntity
  | PointEntity
  | ForeignEntity;

export type EntityKind = Entity["kind"];

export type EntityShape = Entity extends infer E ? (E extends Entity ? Omit<E, keyof EntityProps> : never) : never;

export type Layer = {
  name: string;
  color: number;
  rgb?: number;
  linetype: string;
  lineweight: number;
  on: boolean;
  frozen: boolean;
  locked: boolean;
};

export type Linetype = {
  name: string;
  description: string;
  pattern: number[];
};

export type Block = {
  name: string;
  base: Vec;
  flags: number;
  entities: Entity[];
};

export type UnitSystem = "decimal" | "architectural" | "metric";
export type MetricUnit = "mm" | "cm" | "m";

export type Units = {
  system: UnitSystem;
  precision: number;
  metricUnit: MetricUnit;
};

export const DEFAULT_UNITS: Units = { system: "decimal", precision: 4, metricUnit: "mm" };
