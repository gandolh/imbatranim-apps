import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

export type ConverterRequest = { dwg: Uint8Array };
export type ConverterReply = { ok: true; dxf: Uint8Array } | { ok: false; detail: string };

type LibreDwgModule = {
  LibreDwg: {
    create(wasmDir: string): Promise<{ dwg_write_dxf(bytes: Uint8Array): Uint8Array | null }>;
  };
};

async function convert(dwg: Uint8Array): Promise<ConverterReply> {
  const lib = (await import("@mlightcad/libredwg-web")) as unknown as LibreDwgModule;
  const wasmDir = fileURLToPath(new URL("../wasm", import.meta.resolve("@mlightcad/libredwg-web")));
  const libredwg = await lib.LibreDwg.create(wasmDir);
  const dxf = libredwg.dwg_write_dxf(dwg);
  if (!dxf) return { ok: false, detail: "LibreDWG returned no DXF" };
  return { ok: true, dxf: gzipSync(dxf) };
}

process.once("message", (msg: ConverterRequest) => {
  convert(msg.dwg).then(
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a forked child always has an IPC channel
    (reply) => process.send!(reply, () => process.exit(0)),
    (err: unknown) =>
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a forked child always has an IPC channel
      process.send!({ ok: false, detail: String(err).slice(0, 300) } satisfies ConverterReply, () => process.exit(0)),
  );
});
