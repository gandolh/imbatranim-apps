import type { MouseEvent } from "react";

export type MenuAnchor = { x: number; y: number };

export const anchorOf = (e: MouseEvent): MenuAnchor => {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return { x: r.left, y: r.bottom };
};

export const keepFocus = (e: MouseEvent) => e.preventDefault();

export const FOCUS_RING = "focus-visible:ring-primary focus-visible:ring-2 focus-visible:ring-inset";

export const SELECTED =
  "data-[pressed]:border-primary data-[pressed]:bg-primary-container data-[pressed]:text-on-primary-container data-[pressed]:hover:bg-primary-container data-[pressed]:focus-visible:ring-on-primary-container";

export const TOOL =
  "h-[32px] max-[600px]:h-target gap-[6px] rounded-control border-outline-variant bg-surface-container-lowest px-[8px] text-control font-normal text-on-surface hover:border-outline-variant hover:bg-surface-container-high active:bg-surface-container-highest [&_svg]:text-on-surface-variant";
