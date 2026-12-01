import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Config } from "./config.ts";
import { createConverter, dwgRoutes, type Converter } from "./features/dwg/index.ts";
import { healthRoutes } from "./features/health/index.ts";
import { errors } from "./plugins/errors.ts";
import { websocketSupport } from "./plugins/websocket.ts";

type ServerOptions = Pick<FastifyServerOptions, "logger" | "requestTimeout" | "connectionTimeout">;

export type BuildAppOptions = {
  server?: ServerOptions;
  convert?: Converter & { close?: () => void };
  idleMs?: number;
};

export async function buildApp(config: Config, options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: config.logLevel }, ...options.server });
  const convert = options.convert ?? createConverter({ log: (line) => app.log.warn(line) });

  app.addHook("onClose", async () => {
    convert.close?.();
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(errors);
  await app.register(websocketSupport);

  await app.register(healthRoutes);
  await app.register(dwgRoutes, { convert, idleMs: options.idleMs ?? 30_000 });

  return app;
}
