import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import type { DomElementLike, PageViewport, PdfDoc, Rect, Render, TextHit, TextLayerHandle } from "@pdfcore/engine";
import type { Engine } from "../app/engine";
import { PageAnnotateLayer } from "../lazy";

const MAX_DPR = 2;

const HIT_CLASS = "bg-primary/25 mix-blend-multiply";

export interface PageViewProps {
  render: Render;
  doc: PdfDoc | null;
  engine: Engine | null;
  pageNumber: number;
  width: number;
  height: number;
  scale: number;
  renderEpoch: number;
  hits: TextHit[];
  activeRects: Rect[] | null;
  onMeasured: (index0: number, w: number, h: number) => void;
  onPainted: () => void;
}

export function PageView({
  render,
  doc,
  engine,
  pageNumber,
  width,
  height,
  scale,
  renderEpoch,
  hits,
  activeRects,
  onMeasured,
  onPainted,
}: PageViewProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textHostRef = useRef<HTMLDivElement>(null);
  const [textLayer, setTextLayer] = useState<TextLayerHandle | null>(null);
  const renderChain = useRef<Promise<unknown>>(Promise.resolve());
  const [vp, setVp] = useState<PageViewport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const run = async () => {
      try {
        const viewport = await render.viewport(pageNumber, { scale });
        if (cancelled) return;
        onMeasured(pageNumber - 1, viewport.width / viewport.scale, viewport.height / viewport.scale);

        const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
        await render.page(pageNumber, canvas, { scale: scale * dpr });
        if (cancelled) return;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        setVp(viewport);
        setFailed(false);
        onPainted();
      } catch (err) {
        if (!cancelled) {
          setFailed(true);
          onPainted();
          // eslint-disable-next-line no-console -- keeps the error object that the failed-page state drops
          console.error(`render page ${pageNumber} failed`, err);
        }
      }
    };

    renderChain.current = renderChain.current.then(run, run);

    return () => {
      cancelled = true;
    };
  }, [render, pageNumber, scale, renderEpoch, onMeasured, onPainted]);

  useEffect(() => {
    const host = textHostRef.current;
    if (!host || !vp || !doc || !engine) return;
    let cancelled = false;
    let handle: TextLayerHandle | null = null;
    void (async () => {
      try {
        const items = await doc.text.extract({ pages: [pageNumber] });
        if (cancelled) return;
        host.style.width = `${vp.width}px`;
        host.style.height = `${vp.height}px`;
        handle = engine.buildTextLayer({
          document,
          container: host as unknown as DomElementLike,
          items,
          viewport: vp,
        });
        setTextLayer(handle);
      } catch (err) {
        // eslint-disable-next-line no-console -- a failed text layer has no UI; the page stays readable without it
        if (!cancelled) console.error(`text layer for page ${pageNumber} failed`, err);
      }
    })();
    return () => {
      cancelled = true;
      handle?.destroy();
      setTextLayer((cur) => (cur === handle ? null : cur));
    };
  }, [doc, engine, pageNumber, vp, renderEpoch]);

  useEffect(() => {
    if (!textLayer) return;
    if (hits.length) {
      textLayer.highlightRects(
        hits.flatMap((h) => h.rects),
        { className: HIT_CLASS },
      );
    } else {
      textLayer.clearHighlights();
    }
  }, [hits, textLayer]);

  const activeBoxes = useMemo(() => {
    if (!vp || !engine || !activeRects || !activeRects.length) return [];
    return engine.layoutHighlightRects(activeRects, vp);
  }, [vp, engine, activeRects]);

  return (
    <div className="relative" data-page={pageNumber} style={{ width, height }}>
      <div
        className="ring-outline-variant relative overflow-hidden bg-white shadow-md ring-1"
        style={{ width, height }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 block" />
        <div ref={textHostRef} className="pdfcore-text-layer selection:bg-primary/40 absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 z-[3]" aria-hidden="true">
          {activeBoxes.map((b, i) => (
            <span
              key={i}
              className="bg-primary/35 ring-primary absolute mix-blend-multiply ring-[1.5px]"
              style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            />
          ))}
        </div>
        {vp && doc && (
          <Suspense fallback={null}>
            <PageAnnotateLayer page={pageNumber} vp={vp} />
          </Suspense>
        )}
        {failed && (
          <div className="bg-surface-container text-on-surface-variant text-control absolute inset-0 grid place-items-center">
            Could not render this page.
          </div>
        )}
      </div>
      <span className="text-on-surface-variant text-tiny absolute right-1 -bottom-5 tabular-nums select-none">
        {pageNumber}
      </span>
    </div>
  );
}
