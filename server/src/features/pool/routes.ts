import { poolInfoSchema } from "@lantern/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { Pool } from "./store.js";

export const poolRoutes: FastifyPluginAsyncZod<{ pool: Pool }> = async (app, { pool }) => {
  app.get("/v1/pool", { schema: { response: { 200: poolInfoSchema } } }, async () => pool.info());
};
