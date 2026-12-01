import type { Rect } from "../api/types.js";

export type FieldType =
  "text" | "checkbox" | "radio" | "dropdown" | "listbox" | "signature";

export type FieldValue = string | boolean | string[];

export interface FieldInfo {
  name: string;
  type: FieldType;
  page: number;
  rect: Rect;
  value: FieldValue;
  options?: string[];
  readonly: boolean;
  required: boolean;
  maxLength?: number;
}

export interface Forms {
  list(): FieldInfo[];

  get(name: string): FieldInfo | undefined;

  set(name: string, value: FieldValue): void;

  flatten(names?: string[]): void;
}
