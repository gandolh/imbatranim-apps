import type { SuperDoc as SuperDocClass } from "@harbour-enterprises/superdoc";

export type DocMatch = { readonly __brand?: "DocMatch" };

export type DocEngine = {
  exportDocx: () => Promise<ArrayBuffer>;
  search: (text: string, opts?: { caseSensitive?: boolean }) => DocMatch[];
  goToMatch: (match: DocMatch) => void;
  html: () => string;
  editCount: () => number;
  destroy: () => void;
};

type CreateDocEngineOptions = {
  editor: HTMLElement;
  toolbar: string;
  file: File;
  onReady: () => void;
  onEdit: () => void;
  onError: (err: unknown) => void;
  fitWidth?: boolean;
  onZoom?: (percent: number) => void;
};

const HIDDEN_HOST_WRAPPER = "presentation-editor__hidden-host-wrapper";
const STORY_HOST_WRAPPER = "presentation-editor__story-hidden-host-wrapper";
const UI_SURFACE = "data-editor-ui-surface";

type PresentationLike = {
  editor?: EditorLike;
  getActiveEditor?: () => EditorLike;
  on?: (event: string, fn: () => void) => void;
  off?: (event: string, fn: () => void) => void;
};
type EditorLike = { view?: { dom?: Element | null } | null } | null | undefined;

function presentationOf(editor: unknown): PresentationLike | null {
  if (!editor || typeof editor !== "object") return null;
  const candidate = editor as PresentationLike & { presentationEditor?: PresentationLike | null };
  if (typeof candidate.getActiveEditor === "function") return candidate;
  return candidate.presentationEditor ?? null;
}

function keepInputInItsWindow(presentation: PresentationLike, doc: Document): () => void {
  let marked: Element | null = null;
  const wrapperOf = (editor: EditorLike) => editor?.view?.dom?.closest?.(`.${HIDDEN_HOST_WRAPPER}`) ?? null;
  const sync = () => {
    const instances = doc.querySelectorAll(`.${HIDDEN_HOST_WRAPPER}:not(.${STORY_HOST_WRAPPER})`).length;
    const next = instances > 1 ? (wrapperOf(presentation.getActiveEditor?.()) ?? wrapperOf(presentation.editor)) : null;
    if (marked && marked !== next) marked.removeAttribute(UI_SURFACE);
    next?.setAttribute(UI_SURFACE, "");
    marked = next;
  };
  const surfaceEvents = ["activeSurfaceChange", "headerFooterModeChanged"];
  surfaceEvents.forEach((event) => presentation.on?.(event, sync));
  const observer = new MutationObserver(sync);
  observer.observe(doc.body, { childList: true });
  sync();
  return () => {
    observer.disconnect();
    surfaceEvents.forEach((event) => presentation.off?.(event, sync));
    marked?.removeAttribute(UI_SURFACE);
    marked = null;
  };
}

export async function createDocEngine(opts: CreateDocEngineOptions): Promise<DocEngine> {
  const { SuperDoc } = await import("@harbour-enterprises/superdoc");

  let readyFired = false;
  let editCount = 0;
  let releaseInput: (() => void) | null = null;
  const superdoc: SuperDocClass = new SuperDoc({
    selector: opts.editor,
    toolbar: opts.toolbar,
    document: opts.file,
    documentMode: "editing",
    telemetry: { enabled: false },
    onZoomChange: ({ zoom }) => opts.onZoom?.(zoom),
    onReady: () => {
      if (!readyFired) {
        readyFired = true;
        if (opts.fitWidth) superdoc.setZoomMode("fit-width");
        const presentation = presentationOf(superdoc.activeEditor);
        if (presentation) {
          releaseInput = keepInputInItsWindow(presentation, opts.editor.ownerDocument);
        }
        opts.onReady();
      }
    },
    onEditorUpdate: () => {
      editCount++;
      opts.onEdit();
    },
    onContentError: ({ error }) => opts.onError(error),
    // eslint-disable-next-line no-console -- SuperDoc's own exceptions are diagnostics with no UI to go to
    onException: (params) => console.warn("[docs] superdoc exception", params),
  });

  return {
    exportDocx: async () => {
      const blob = await superdoc.export({ exportType: ["docx"], triggerDownload: false });
      return blob.arrayBuffer();
    },
    search: (text, opts) => {
      const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(escaped, opts?.caseSensitive ? "g" : "gi");
      return (superdoc.search(pattern) ?? []) as DocMatch[];
    },
    goToMatch: (match) => {
      const doc = opts.editor.ownerDocument;
      const before = doc.activeElement;
      superdoc.goToSearchResult(match as Parameters<typeof superdoc.goToSearchResult>[0]);
      if (before instanceof HTMLElement && before !== doc.body && doc.activeElement !== before) {
        before.focus({ preventScroll: true });
      }
    },
    html: () => (superdoc.getHTML() ?? []).join("\n"),
    editCount: () => editCount,
    destroy: () => {
      releaseInput?.();
      releaseInput = null;
      try {
        superdoc.destroy();
      } catch {
        // best-effort teardown
      }
    },
  };
}
