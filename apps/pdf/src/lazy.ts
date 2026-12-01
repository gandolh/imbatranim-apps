import { lazy } from "react";

export const ThumbnailsPanel = lazy(() =>
  import("./panels/ThumbnailsPanel").then((m) => ({ default: m.ThumbnailsPanel })),
);
export const OutlinePanel = lazy(() => import("./panels/OutlinePanel").then((m) => ({ default: m.OutlinePanel })));
export const FormsPanel = lazy(() => import("./forms/FormsPanel").then((m) => ({ default: m.FormsPanel })));
export const AnnotateToolbar = lazy(() =>
  import("./editor/AnnotateToolbar").then((m) => ({ default: m.AnnotateToolbar })),
);
export const PageAnnotateLayer = lazy(() =>
  import("./editor/PageAnnotateLayer").then((m) => ({ default: m.PageAnnotateLayer })),
);
export const SignatureDialog = lazy(() =>
  import("./editor/SignatureDialog").then((m) => ({ default: m.SignatureDialog })),
);
export const OrganizeView = lazy(() => import("./organize/OrganizeView").then((m) => ({ default: m.OrganizeView })));
