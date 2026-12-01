export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export type ZoomMode = "fit-width" | "fit-page" | "fixed";

export type Zoom = { mode: ZoomMode; scale: number };

export const DEFAULT_ZOOM: Zoom = { mode: "fit-width", scale: 1 };

const MIN_SCALE = 0.1;
const MAX_SCALE = 4;

function clamp(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, n));
}

function isPositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

export function resolveScale(
  zoom: Zoom,
  slide: { width: number; height: number },
  viewport: { width: number; height: number },
): number {
  if (zoom.mode === "fixed") return clamp(zoom.scale);
  if (!isPositive(slide.width) || !isPositive(slide.height)) return 1;
  if (!isPositive(viewport.width) || !isPositive(viewport.height)) return 1;

  if (zoom.mode === "fit-width") return clamp(viewport.width / slide.width);
  return clamp(Math.min(viewport.width / slide.width, viewport.height / slide.height));
}

export function stepZoom(current: number, direction: 1 | -1): Zoom {
  const steps = ZOOM_STEPS as readonly number[];
  if (direction === 1) {
    const next = steps.find((s) => s > current + 1e-6);
    return { mode: "fixed", scale: next ?? steps[steps.length - 1] };
  }
  const prev = [...steps].reverse().find((s) => s < current - 1e-6);
  return { mode: "fixed", scale: prev ?? steps[0] };
}

export function zoomLabel(zoom: Zoom, resolved: number): string {
  if (zoom.mode === "fit-width") return "Fit width";
  if (zoom.mode === "fit-page") return "Fit page";
  return `${Math.round(resolved * 100)}%`;
}
