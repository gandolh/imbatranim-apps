import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import type { Rect, TextHit } from "@pdfcore/engine";
import { useTopWindowKeydown } from "@imbatranim/ui";
import { useReader } from "../app/context";
import { MAX_SCALE, MIN_SCALE } from "../app/useReaderController";
import { PageView } from "./PageView";

const GAP = 12;
const PAD_Y = 16;
const PAD_X = 16;
const CURRENT_LINE = 0.38;

const clampScale = (s: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export function Reader(): JSX.Element {
  const {
    render,
    doc,
    engine,
    pageCount,
    pageDims,
    scale,
    fitMode,
    reportFitScale,
    reportPageDim,
    renderEpoch,
    scrollRequest,
    currentPage,
    setCurrentPage,
    goToPage,
    reportPainted,
    zoomIn,
    zoomOut,
    setFitMode,
    search,
  } = useReader();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [scrollTop, setScrollTop] = useState(0);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setViewport({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [fitAnchor, setFitAnchor] = useState({ mode: fitMode, w: viewport.w, render, page: 1 });
  if (fitAnchor.mode !== fitMode || fitAnchor.w !== viewport.w || fitAnchor.render !== render) {
    setFitAnchor({ mode: fitMode, w: viewport.w, render, page: currentPage });
  }
  const anchorW = pageDims[fitAnchor.page - 1]?.w ?? pageDims[0]?.w ?? 612;
  const fitScale = useMemo(() => {
    if (!viewport.w) return null;
    const availW = viewport.w - PAD_X * 2;
    if (fitMode === "width") return clampScale(availW / anchorW);
    if (fitMode === "page") {
      const cur = pageDims[currentPage - 1];
      if (!cur) return null;
      const availH = viewport.h - PAD_Y * 2;
      return clampScale(Math.min(availW / cur.w, availH / cur.h));
    }
    return null;
  }, [fitMode, viewport.w, viewport.h, anchorW, pageDims, currentPage]);
  const effectiveScale = fitScale ?? scale;
  useEffect(() => {
    if (fitScale !== null) reportFitScale(fitScale);
  }, [fitScale, reportFitScale]);

  const layout = useMemo(() => {
    const tops: number[] = [];
    const sizes: Array<{ w: number; h: number }> = [];
    let y = PAD_Y;
    for (let i = 0; i < pageCount; i++) {
      const d = pageDims[i] ?? { w: 612, h: 792, measured: false };
      const w = d.w * effectiveScale;
      const h = d.h * effectiveScale;
      tops.push(y);
      sizes.push({ w, h });
      y += h + GAP;
    }
    const total = pageCount ? y - GAP + PAD_Y : 0;
    return { tops, sizes, total };
  }, [pageCount, pageDims, effectiveScale]);

  const contentWidth = useMemo(() => layout.sizes.reduce((m, s) => Math.max(m, s.w), 0) + PAD_X * 2, [layout]);

  const stripW = Math.max(contentWidth, viewport.w);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !viewport.w) return;
    el.scrollLeft = Math.max(0, (stripW - viewport.w) / 2);
  }, [stripW, viewport.w]);

  const raf = useRef(0);
  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      setScrollTop(el.scrollTop);
      const probe = el.scrollTop + el.clientHeight * CURRENT_LINE;
      let page = 1;
      for (let i = 0; i < layout.tops.length; i++) {
        const top = layout.tops[i] ?? 0;
        if (top <= probe) page = i + 1;
        else break;
      }
      if (page !== currentPage) setCurrentPage(page);
    });
  }, [layout, currentPage, setCurrentPage]);

  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    },
    [],
  );

  useEffect(() => {
    if (!scrollRequest) return;
    const el = scrollRef.current;
    if (!el) return;
    const top = layout.tops[scrollRequest.page - 1];
    if (top == null) return;
    el.scrollTo({ top: Math.max(0, top - PAD_Y + 2), behavior: "auto" });
    setScrollTop(el.scrollTop);
  }, [scrollRequest, layout]);

  useTopWindowKeydown((e) => {
    const el = scrollRef.current;
    if (!el) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const page = el.clientHeight * 0.92;
    const shown = layout.sizes[currentPage - 1];
    const fitsWidth = !shown || shown.w + PAD_X * 2 <= el.clientWidth + 1;
    switch (e.key) {
      case "ArrowLeft":
        if (!fitsWidth) break;
        goToPage(currentPage - 1);
        e.preventDefault();
        break;
      case "ArrowRight":
        if (!fitsWidth) break;
        goToPage(currentPage + 1);
        e.preventDefault();
        break;
      case "ArrowDown":
        el.scrollBy({ top: 90 });
        e.preventDefault();
        break;
      case "ArrowUp":
        el.scrollBy({ top: -90 });
        e.preventDefault();
        break;
      case "PageDown":
        el.scrollBy({ top: page });
        e.preventDefault();
        break;
      case "PageUp":
        el.scrollBy({ top: -page });
        e.preventDefault();
        break;
      case " ":
        el.scrollBy({ top: e.shiftKey ? -page : page });
        e.preventDefault();
        break;
      case "Home":
        el.scrollTo({ top: 0 });
        e.preventDefault();
        break;
      case "End":
        el.scrollTo({ top: el.scrollHeight });
        e.preventDefault();
        break;
      case "+":
      case "=":
        zoomIn();
        e.preventDefault();
        break;
      case "-":
        zoomOut();
        e.preventDefault();
        break;
      case "0":
        setFitMode("actual");
        e.preventDefault();
        break;
      default:
    }
  });

  const hitsByPage = useMemo(() => {
    const map = new Map<number, TextHit[]>();
    for (const h of search.hits) {
      const arr = map.get(h.page);
      if (arr) arr.push(h);
      else map.set(h.page, [h]);
    }
    return map;
  }, [search.hits]);

  const activeHit = search.activeIndex >= 0 ? search.hits[search.activeIndex] : undefined;

  const overscan = viewport.h || 800;
  const windowTop = scrollTop - overscan;
  const windowBottom = scrollTop + (viewport.h || 800) + overscan;

  const pages: JSX.Element[] = [];
  if (render && viewport.w > 0) {
    for (let i = 0; i < pageCount; i++) {
      const top = layout.tops[i] ?? 0;
      const size = layout.sizes[i] ?? { w: 0, h: 0 };
      if (top + size.h < windowTop || top > windowBottom) continue;
      const pageNo = i + 1;
      const pageHits = hitsByPage.get(pageNo) ?? [];
      const activeRects: Rect[] | null = activeHit && activeHit.page === pageNo ? activeHit.rects : null;
      pages.push(
        <div
          key={`${pageNo}-${renderEpoch}`}
          className="absolute top-0 left-1/2 will-change-transform"
          style={{ transform: `translate(-50%, ${top}px)`, width: size.w }}
        >
          <PageView
            render={render}
            doc={doc}
            engine={engine}
            pageNumber={pageNo}
            width={size.w}
            height={size.h}
            scale={effectiveScale}
            renderEpoch={renderEpoch}
            hits={pageHits}
            activeRects={activeRects}
            onMeasured={reportPageDim}
            onPainted={reportPainted}
          />
        </div>,
      );
    }
  }

  return (
    <div
      ref={scrollRef}
      className="bg-desk focus-visible:ring-primary relative min-w-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
      onScroll={onScroll}
      tabIndex={0}
      role="region"
      aria-label="Document pages"
    >
      <div
        className="relative mx-auto"
        style={{
          height: layout.total,
          width: stripW,
        }}
      >
        {pages}
      </div>
    </div>
  );
}
