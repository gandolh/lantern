import {
  errorBodySchema,
  exportResponseSchema,
  listQuerySchema,
  listResponseSchema,
  LISTS,
  type ListName,
  type PoolTitle,
  type StateFilter,
} from "@lantern/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import { toPoolTitle, type Pool } from "../pool/index.js";
import { fail } from "../../plugins/errors.js";
import type { StoredRecord } from "../sources/index.js";
import type { Records } from "../sources/index.js";
import type { StatesStore } from "../states/index.js";
import { currentUserId } from "../../plugins/auth/index.js";

const PAGE = 50;

function fromRecord(imdbId: string, record: StoredRecord | null | undefined): PoolTitle {
  return {
    imdbId,
    kind: record?.type === "series" ? "series" : "movie",
    imdbType: record?.type ?? "unknown",
    title: record?.title ?? imdbId,
    year: record?.year ?? null,
    endYear: record?.endYear ?? null,
    runtime: record?.runtime ?? null,
    genres: record?.genres ?? [],
    rating: record?.scores.imdb?.rating ?? 0,
    votes: record?.scores.imdb?.votes ?? 0,
  };
}

export const listRoutes: FastifyPluginAsyncZod<{ states: StatesStore; pool: Pool; records: Records }> = async (
  app,
  deps,
) => {
  app.get("/v1/lists/export", { schema: { response: { 200: exportResponseSchema } } }, async (request) => {
    const rows = deps.states.all(currentUserId(request));
    const pooled = deps.pool.getMany(rows.map((row) => row.imdbId));
    return {
      titles: rows.map((row) => {
        const inPool = pooled.get(row.imdbId);
        const { title, year } = inPool ? toPoolTitle(inPool) : fromRecord(row.imdbId, deps.records.cached(row.imdbId));
        return { imdbId: row.imdbId, title, year, verdict: row.state, date: new Date(row.updatedAt).toISOString() };
      }),
    };
  });

  app.get(
    "/v1/lists/:list",
    {
      schema: {
        params: z.object({ list: z.string() }),
        querystring: listQuerySchema,
        response: { 200: listResponseSchema, 404: errorBodySchema },
      },
    },
    async (request, reply) => {
      const list = request.params.list as ListName;
      if (!LISTS.includes(list))
        return fail(reply, 404, { code: "not_found", message: `no list ${request.params.list}` });
      const query = request.query;
      const userId = currentUserId(request);
      const state: StateFilter =
        list === "watchlist"
          ? "want_to_watch"
          : list === "not-interested"
            ? "not_interested"
            : (query.rating ?? "rated");
      const page = deps.states.list(userId, { state, kind: query.kind, limit: PAGE, cursor: query.cursor });
      const ids = page.rows.map((row) => row.imdbId);
      const pooled = deps.pool.getMany(ids);
      const posters = deps.records.withPosters(ids);
      return {
        rows: page.rows.map((row) => {
          const inPool = pooled.get(row.imdbId);
          return {
            title: inPool ? toPoolTitle(inPool) : fromRecord(row.imdbId, deps.records.cached(row.imdbId)),
            state: row.state,
            updatedAt: row.updatedAt,
            poster: posters.has(row.imdbId),
            inPool: inPool !== undefined,
          };
        }),
        next: page.next,
        counts: deps.states.counts(userId),
      };
    },
  );
};
