import type { AnnotationSpec, Color, SignatureMark } from "@pdfcore/engine";

export type AnnotateTool =
  "select" | "highlight" | "underline" | "strikeout" | "ink" | "rect" | "line" | "arrow" | "freeText" | "note" | "sign";

export interface Swatch {
  name: string;
  color: Color;
}

export interface EditorController {
  tool: AnnotateTool;
  setTool: (tool: AnnotateTool) => void;
  color: Color;
  setColor: (color: Color) => void;
  opacity: number;
  setOpacity: (opacity: number) => void;
  strokeWidth: number;
  setStrokeWidth: (width: number) => void;

  signMark: SignatureMark | null;
  setSignMark: (mark: SignatureMark | null) => void;
  signDialogOpen: boolean;
  openSignDialog: () => void;
  openSignDialogForField: (name: string) => void;
  closeSignDialog: () => void;
  applySignatureMark: (mark: SignatureMark) => void;

  selectedId: string | null;
  setSelectedId: (id: string | null) => void;

  addAnnotation: (spec: AnnotationSpec) => string;
  deleteAnnotation: (id: string) => Promise<void>;
  addedIds: ReadonlySet<string>;

  syncRaster: () => Promise<void>;
  saveToDisk: () => Promise<void>;
  exportCopy: () => Promise<void>;
  busy: boolean;
}
