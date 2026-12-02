import { imdbIdSchema, POSTER_SIZES, sourcesResponseSchema, type PosterSize } from "@lantern/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { fail } from "../../plugins/errors.js";
import { NoKeyError, SourceError, type FetchLike } from "./http.js";
import type { PosterStore } from "./poster-store.js";
import { createPosters } from "./posters.js";
import type { Records } from "./records.js";

export function sourceFailure(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof NoKeyError) return fail(reply, 503, { code: "no_key", message: error.message });
  if (error instanceof SourceError) {
    reply.log.warn({ failure: error.failure, status: error.status }, error.message);
    return fail(reply, 502, { code: "source_failed", message: error.message });
  }
  throw error;
}

const posterParams = z.object({ id: z.string() });
const posterQuery = z.object({ size: z.string().optional() });

export interface SourceRoutesOptions {
  records: Records;
  posterFetch: FetchLike;
  posterStore?: PosterStore;
  seen?: (imdbId: string) => boolean;
}

export const sourceRoutes: FastifyPluginAsyncZod<SourceRoutesOptions> = async (
  app,
  { records, posterFetch, posterStore, seen = () => false },
) => {
  const posters = createPosters({ fetch: posterFetch, store: posterStore, seen });

  app.get("/v1/sources", { schema: { response: { 200: sourcesResponseSchema } } }, async () => records.status);

  app.get("/v1/posters/:id", { schema: { params: posterParams, querystring: posterQuery } }, async (request, reply) => {
    const id = imdbIdSchema.safeParse(request.params.id);
    const size = request.query.size ?? "normal";
    if (!id.success || !(POSTER_SIZES as readonly string[]).includes(size)) {
      return fail(reply, 404, { code: "not_found", message: "no such poster" });
    }
    const posterUrl = records.cached(id.data)?.posterUrl;
    if (!posterUrl) return fail(reply, 404, { code: "not_found", message: "no poster kept for this title" });
    const poster = await posters.answer(id.data, posterUrl, size as PosterSize, request.log);
    if (!poster.ok)
      return fail(reply, poster.status, {
        code: poster.status === 404 ? "not_found" : "source_failed",
        message: poster.reason,
      });
    reply.header("cache-control", poster.cacheControl);
    if (poster.etag !== undefined) {
      reply.header("etag", poster.etag);
      if (request.headers["if-none-match"] === poster.etag) return reply.code(304).send();
    }
    return reply.type(poster.type).send(poster.bytes);
  });
};
