import type { DocumentMetadata, OutlineNode, PdfDoc, Render, TextHit } from "@pdfcore/engine";
import type { Engine } from "./engine";

export type FitMode = "width" | "page" | "actual" | "custom";

export type PanelTab = "thumbnails" | "outline" | (string & {});

export type ViewMode = "read" | "organize" | (string & {});

export interface PageDim {
  w: number;
  h: number;
  measured: boolean;
}

export interface SearchState {
  query: string;
  hits: TextHit[];
  activeIndex: number;
  busy: boolean;
  ran: boolean;
}

export interface SaveTarget {
  root: string;
  path: string;
  version: string | null;
}

export interface ReaderController {
  render: Render | null;
  doc: PdfDoc | null;
  engine: Engine | null;
  engineError: string | null;
  painted: boolean;
  reportPainted: () => void;
  docName: string;
  pageCount: number;
  metadata: DocumentMetadata | null;
  outline: OutlineNode[];
  pageDims: PageDim[];
  reportPageDim: (index0: number, w: number, h: number) => void;

  openFile: (file: File) => Promise<void>;
  openFromOs: (file: { root: string; path: string }) => Promise<void>;
  openBytes: (bytes: Uint8Array, name: string, target?: SaveTarget | null) => Promise<void>;
  saveTarget: SaveTarget | null;
  setSavedVersion: (version: string | null) => void;
  dirty: boolean;
  markDirty: () => void;
  editCount: () => number;
  markSaved: () => void;
  /** Goes up each time another document starts to open. */
  openCount: () => number;
  loading: boolean;
  error: string | null;

  currentPage: number;
  setCurrentPage: (page: number) => void;
  goToPage: (page: number) => void;
  scrollRequest: { page: number; nonce: number } | null;
  scale: number;
  fitMode: FitMode;
  setFitMode: (mode: FitMode) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setScale: (scale: number, mode?: FitMode) => void;
  reportFitScale: (scale: number) => void;

  panelOpen: boolean;
  togglePanel: () => void;
  panelTab: PanelTab;
  setPanelTab: (tab: PanelTab) => void;
  mode: ViewMode;
  setMode: (mode: ViewMode) => void;

  search: SearchState;
  runSearch: (query: string) => Promise<void>;
  clearSearch: () => void;
  gotoHit: (index: number) => void;
  nextHit: () => void;
  prevHit: () => void;

  bumpRenderEpoch: () => void;
  renderEpoch: number;
  reloadDocument: () => Promise<void>;
}
