import type { FastifyInstance } from "fastify";
import { afterEach } from "vitest";
import { DWG_TO_DXF_PATH } from "@imbatranim-office/shared/dwg";
import { buildApp, type BuildAppOptions } from "../app.ts";
import { loadConfig } from "../config.ts";

const open: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(open.splice(0).map((app) => app.close()));
});

export async function buildTestApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = await buildApp(loadConfig({}), { ...options, server: { logger: false, ...options.server } });
  open.push(app);
  return app;
}

export async function listenTestApp(app: FastifyInstance): Promise<string> {
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as { port: number };
  return `ws://127.0.0.1:${port}${DWG_TO_DXF_PATH}`;
}
