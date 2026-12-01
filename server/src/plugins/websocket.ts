import websocket from "@fastify/websocket";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { MAX_DWG_BYTES } from "@imbatranim-office/shared/dwg";

const wsOptions = { maxPayload: MAX_DWG_BYTES + 1, closeTimeout: 2_000 };

const websocketPlugin: FastifyPluginAsync = async (app) => {
  await app.register(websocket, {
    options: wsOptions,
    preClose(done) {
      for (const client of this.websocketServer.clients) client.close(1001);
      this.websocketServer.close(done);
    },
  });
};

export const websocketSupport = fp(websocketPlugin, { name: "websocket-support" });
