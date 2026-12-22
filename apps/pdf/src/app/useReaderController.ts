import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fileName, useSystem } from "@imbatranim/ui";
import type { DocumentMetadata, OutlineNode, PdfDoc, Render } from "@pdfcore/engine";
import { openFirstPage, PageRender, readerPlatform, warmUpPdfjs } from "../reader/pdfjs";
import { loadEngine, type Engine } from "./engine";
import type { FitMode, PageDim, PanelTab, ReaderController, SaveTarget, SearchState, ViewMode } from "./types";

export const ACTUAL = 96 / 72;
const ZOOM_STEP = 0.25;
export const MIN_SCALE = 0.25 * ACTUAL;
export const MAX_SCALE = 8 * ACTUAL;

const clampScale = (s: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export function steppedScale(scale: number, direction: 1 | -1): number {
  const pct = scale / ACTUAL;
  const onGrid = Math.round(pct / ZOOM_STEP) * ZOOM_STEP;
  const exact = Math.abs(onGrid - pct) < 0.005;
  const next =
    direction > 0
      ? exact
        ? onGrid + ZOOM_STEP
        : Math.ceil(pct / ZOOM_STEP) * ZOOM_STEP
      : exact
        ? onGrid - ZOOM_STEP
        : Math.floor(pct / ZOOM_STEP) * ZOOM_STEP;
  return clampScale(next * ACTUAL);
}

const EMPTY_SEARCH: SearchState = {
  query: "",
  hits: [],
  activeIndex: -1,
  busy: false,
  ran: false,
};

const msgOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

async function measurePages(render: Render): Promise<PageDim[] | null> {
  if (!(render instanceof PageRender)) return null;
  try {
    return (await render.pageSizes()).map((s) => ({ ...s, measured: true }));
  } catch {
    return null;
  }
}

type PendingOpen = { openId: number; bytes: Uint8Array; first: PageRender };

function warmUp(): void {
  warmUpPdfjs().catch(() => undefined);
}

export function useReaderController(): ReaderController {
  const system = useSystem();
  const [render, setRender] = useState<Render | null>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [painted, setPainted] = useState(false);
  const [docName, setDocName] = useState("");
  const [saveTarget, setSaveTarget] = useState<SaveTarget | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [metadata, setMetadata] = useState<DocumentMetadata | null>(null);
  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [pageDims, setPageDims] = useState<PageDim[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [scrollRequest, setScrollRequest] = useState<{
    page: number;
    nonce: number;
  } | null>(null);
  const [scale, setScaleState] = useState(ACTUAL);
  const [fitMode, setFitModeState] = useState<FitMode>("width");

  const [panelOpen, setPanelOpen] = useState(true);
  const [panelTab, setPanelTab] = useState<PanelTab>("thumbnails");
  const [mode, setMode] = useState<ViewMode>("read");

  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  const [renderEpoch, setRenderEpoch] = useState(0);

  const openIdRef = useRef(0);
  const [openSeq, setOpenSeq] = useState(0);
  const pendingRef = useRef<PendingOpen | null>(null);

  useEffect(() => () => render?.dispose(), [render]);
  useEffect(() => () => doc?.dispose(), [doc]);

  const searchRef = useRef(search);
  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  const editCountRef = useRef(0);
  const markDirty = useCallback(() => {
    editCountRef.current += 1;
    setDirty(true);
  }, []);
  const editCount = useCallback(() => editCountRef.current, []);
  const markSaved = useCallback(() => setDirty(false), []);
  const openCount = useCallback(() => openIdRef.current, []);
  const reportPainted = useCallback(() => setPainted(true), []);
  const setSavedVersion = useCallback((version: string | null) => {
    setSaveTarget((t) => (t ? { ...t, version } : t));
  }, []);

  const openBytes = useCallback(async (bytes: Uint8Array, name: string, target: SaveTarget | null = null) => {
    const openId = ++openIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const first = await openFirstPage(bytes);
      if (openId !== openIdRef.current) {
        first.render.dispose();
        return;
      }
      pendingRef.current = { openId, bytes, first: first.render };
      setOpenSeq(openId);
      setRender(first.render);
      setDoc(null);
      setEngineError(null);
      setPainted(false);
      setDocName(name);
      setSaveTarget(target);
      setDirty(false);
      setPageCount(first.pageCount);
      setMetadata(null);
      setOutline([]);
      setPageDims(
        Array.from({ length: first.pageCount }, (_, i) => ({
          ...first.size,
          measured: i === 0,
        })),
      );
      setCurrentPage(1);
      setSearch(EMPTY_SEARCH);
      setMode("read");
      setRenderEpoch((e) => e + 1);
      setScrollRequest({ page: 1, nonce: Date.now() });
    } catch (err) {
      if (openId !== openIdRef.current) return;
      pendingRef.current = null;
      setRender(null);
      setDoc(null);
      setPageCount(0);
      setSaveTarget(null);
      setError(`Could not open “${name}”: ${msgOf(err)}`);
    } finally {
      if (openId === openIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const pending = pendingRef.current;
    if (!painted || !pending || pending.openId !== openSeq) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (pendingRef.current !== pending) return;
      pendingRef.current = null;
      void (async () => {
        const current = () => openIdRef.current === pending.openId;
        const sizes = measurePages(pending.first);
        try {
          const loaded = await loadEngine();
          const engineDoc = await loaded.PdfDoc.load(pending.bytes, readerPlatform(pending.first));
          if (!current()) return;
          setEngine(loaded);
          setDoc(engineDoc);
          setMetadata(engineDoc.metadata());
          void engineDoc.outline
            .tree()
            .then((tree) => {
              if (current()) setOutline(tree);
            })
            .catch(() => {
              if (current()) setOutline([]);
            });
        } catch (err) {
          if (!current()) return;
          const reason = msgOf(err);
          setEngineError(reason);
          system.notify({
            title: "Opened read-only",
            body: `This PDF can be read but not searched, annotated or saved: ${reason}`,
            level: "warning",
          });
        }
        const measured = await sizes;
        if (measured && current()) setPageDims(measured);
      })();
    };
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(start, 0);
    });
    const fallback = setTimeout(start, 500);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }, [painted, openSeq, system]);

  const openFile = useCallback(
    async (file: File) => {
      warmUp();
      const bytes = new Uint8Array(await file.arrayBuffer());
      await openBytes(bytes, file.name);
    },
    [openBytes],
  );

  const openFromOs = useCallback(
    async (file: { root: string; path: string }) => {
      setLoading(true);
      warmUp();
      try {
        const { bytes, version } = await system.fs.readWithVersion(file.root, file.path);
        await openBytes(new Uint8Array(bytes), fileName(file.path, "document.pdf"), {
          root: file.root,
          path: file.path,
          version,
        });
      } catch (err) {
        setLoading(false);
        system.notify({ title: "Could not open PDF", body: msgOf(err), level: "error" });
      }
    },
    [openBytes, system],
  );

  const reportPageDim = useCallback((index0: number, w: number, h: number) => {
    setPageDims((prev) => {
      const cur = prev[index0];
      if (cur && cur.measured && Math.abs(cur.w - w) < 0.5 && Math.abs(cur.h - h) < 0.5) {
        return prev;
      }
      const next = prev.slice();
      next[index0] = { w, h, measured: true };
      return next;
    });
  }, []);

  const goToPage = useCallback(
    (page: number) => {
      const clamped = Math.min(Math.max(1, page), Math.max(1, pageCount));
      setScrollRequest({ page: clamped, nonce: Date.now() });
    },
    [pageCount],
  );

  const setScale = useCallback((next: number, nextMode: FitMode = "custom") => {
    setScaleState(clampScale(next));
    setFitModeState(nextMode);
  }, []);

  const setFitMode = useCallback((m: FitMode) => {
    setFitModeState(m);
    if (m === "actual") setScaleState(ACTUAL);
  }, []);

  const zoomIn = useCallback(() => {
    setScaleState((s) => steppedScale(s, 1));
    setFitModeState("custom");
  }, []);

  const zoomOut = useCallback(() => {
    setScaleState((s) => steppedScale(s, -1));
    setFitModeState("custom");
  }, []);

  const reportFitScale = useCallback((next: number) => {
    setScaleState((prev) => (Math.abs(prev - next) < 0.001 ? prev : clampScale(next)));
  }, []);

  const togglePanel = useCallback(() => setPanelOpen((o) => !o), []);

  const runSearch = useCallback(
    async (query: string) => {
      const q = query.trim();
      if (!doc || !q) {
        setSearch({ ...EMPTY_SEARCH, query });
        return;
      }
      setSearch((s) => ({ ...s, query, busy: true }));
      try {
        const hits = await doc.text.search(q, {});
        setSearch({
          query,
          hits,
          activeIndex: hits.length ? 0 : -1,
          busy: false,
          ran: true,
        });
        if (hits[0]) setScrollRequest({ page: hits[0].page, nonce: Date.now() });
      } catch (err) {
        setError(`Search failed: ${msgOf(err)}`);
        setSearch({ query, hits: [], activeIndex: -1, busy: false, ran: true });
      }
    },
    [doc],
  );

  const clearSearch = useCallback(() => setSearch(EMPTY_SEARCH), []);

  const gotoHit = useCallback((index: number) => {
    setSearch((s) => {
      if (!s.hits.length) return s;
      const wrapped = ((index % s.hits.length) + s.hits.length) % s.hits.length;
      const hit = s.hits[wrapped];
      if (hit) setScrollRequest({ page: hit.page, nonce: Date.now() });
      return { ...s, activeIndex: wrapped };
    });
  }, []);

  const nextHit = useCallback(() => {
    setSearch((s) => {
      if (!s.hits.length) return s;
      const wrapped = (s.activeIndex + 1 + s.hits.length) % s.hits.length;
      const hit = s.hits[wrapped];
      if (hit) setScrollRequest({ page: hit.page, nonce: Date.now() });
      return { ...s, activeIndex: wrapped };
    });
  }, []);

  const prevHit = useCallback(() => {
    setSearch((s) => {
      if (!s.hits.length) return s;
      const wrapped = (s.activeIndex - 1 + s.hits.length) % s.hits.length;
      const hit = s.hits[wrapped];
      if (hit) setScrollRequest({ page: hit.page, nonce: Date.now() });
      return { ...s, activeIndex: wrapped };
    });
  }, []);

  const bumpRenderEpoch = useCallback(() => setRenderEpoch((e) => e + 1), []);

  const reloadDocument = useCallback(async () => {
    if (!doc) return;
    const nextRender = doc.render;
    const count = doc.pageCount();
    const dims =
      (await measurePages(nextRender)) ?? doc.pageSizes().map((s) => ({ w: s.width, h: s.height, measured: false }));
    setRender(nextRender);
    setPageCount(count);
    setMetadata(doc.metadata());
    setPageDims(dims);
    setCurrentPage((p) => Math.min(p, Math.max(1, count)));
    try {
      setOutline(await doc.outline.tree());
    } catch {
      setOutline([]);
    }
    const current = searchRef.current;
    if (current.ran && current.query.trim()) void runSearch(current.query);
    setRenderEpoch((e) => e + 1);
  }, [doc, runSearch]);

  return useMemo<ReaderController>(
    () => ({
      render,
      doc,
      engine,
      engineError,
      painted,
      reportPainted,
      docName,
      pageCount,
      metadata,
      outline,
      pageDims,
      reportPageDim,
      openFile,
      openFromOs,
      openBytes,
      saveTarget,
      setSavedVersion,
      dirty,
      markDirty,
      editCount,
      markSaved,
      openCount,
      loading,
      error,
      currentPage,
      setCurrentPage,
      goToPage,
      scrollRequest,
      scale,
      fitMode,
      setFitMode,
      zoomIn,
      zoomOut,
      setScale,
      reportFitScale,
      panelOpen,
      togglePanel,
      panelTab,
      setPanelTab,
      mode,
      setMode,
      search,
      runSearch,
      clearSearch,
      gotoHit,
      nextHit,
      prevHit,
      bumpRenderEpoch,
      renderEpoch,
      reloadDocument,
    }),
    [
      render,
      doc,
      engine,
      engineError,
      painted,
      reportPainted,
      docName,
      pageCount,
      metadata,
      outline,
      pageDims,
      reportPageDim,
      openFile,
      openFromOs,
      openBytes,
      saveTarget,
      setSavedVersion,
      dirty,
      markDirty,
      editCount,
      markSaved,
      openCount,
      loading,
      error,
      currentPage,
      goToPage,
      scrollRequest,
      scale,
      fitMode,
      setFitMode,
      zoomIn,
      zoomOut,
      setScale,
      reportFitScale,
      panelOpen,
      togglePanel,
      panelTab,
      mode,
      search,
      runSearch,
      clearSearch,
      gotoHit,
      nextHit,
      prevHit,
      bumpRenderEpoch,
      renderEpoch,
      reloadDocument,
    ],
  );
}
