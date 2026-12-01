import type { CadDocument, DocumentInit } from "../model/document";

export type ExportKind = "svg" | "pdf";

export type ExportRequest = { kind: ExportKind; title: string; drawing: DocumentInit };

export function exportRequest(doc: CadDocument, kind: ExportKind, title: string): ExportRequest {
  return {
    kind,
    title,
    drawing: {
      entities: doc.all(),
      layers: [...doc.layers.values()],
      linetypes: [...doc.linetypes.values()],
      blocks: [...doc.blocks.values()],
      currentLayer: doc.currentLayer,
      units: doc.units,
    },
  };
}

export function exportInWorker(req: ExportRequest): Promise<Uint8Array> {
  if (typeof Worker === "undefined") return import("./run").then((m) => m.runExport(req));
  return new Promise<Uint8Array>((resolve, reject) => {
    const worker = new Worker(new URL("./export.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<{ ok: true; bytes: Uint8Array } | { ok: false; error: string }>) => {
      worker.terminate();
      if (event.data.ok) resolve(event.data.bytes);
      else reject(new Error(event.data.error));
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "the export worker failed"));
    };
    worker.postMessage(req);
  });
}
