import { existsSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyInstance, type FastifyRequest, type FastifyServerOptions } from "fastify";
import type { Accounts, WardClientOptions } from "../vendor/ward/ward-auth.js";
import { DEV_ORIGIN } from "./config.js";
import { openDatabase, type Db } from "./db.js";
import { authPlugin, pathOf } from "./plugins/auth/index.js";
import { openAccounts } from "./plugins/auth/accounts.js";
import { BODY_LIMIT, errorsPlugin, fail, withoutQuery } from "./plugins/errors.js";
import { cardRoutes } from "./features/cards/index.js";
import { healthRoutes } from "./features/health/index.js";
import { listRoutes } from "./features/lists/index.js";
import { createPool, poolRoutes, type Pool } from "./features/pool/index.js";
import {
  createOmdbClient,
  createPosterStore,
  createRecordCache,
  createRecords,
  sourceRoutes,
  type FetchLike,
  type OmdbClient,
  type PosterStore,
  type Records,
} from "./features/sources/index.js";

import { titleRoutes } from "./features/titles/index.js";
import { createStatesStore, stateRoutes, type StatesStore } from "./features/states/index.js";
import { createSuggester, suggestionRoutes } from "./features/suggestions/index.js";

export const API_PREFIX = "/lantern-api";
export const PAGE_PATH = "/lantern/";

export function stripApiPrefix(url: string, prefix: string = API_PREFIX): string {
  if (!url.startsWith(prefix)) return url;
  const rest = url.slice(prefix.length);
  if (rest === "") return "/";
  if (rest.startsWith("/")) return rest;
  if (rest.startsWith("?")) return `/${rest}`;
  return url;
}

/** The fields Fastify logs of a request, with the path in place of the whole address. */
function loggedRequest(request: FastifyRequest) {
  return {
    method: request.method,
    url: withoutQuery(request.url),
    version: request.headers["accept-version"]?.toString(),
    host: request.host,
    remoteAddress: request.ip,
    remotePort: request.socket.remotePort,
  };
}

function loggerSettings(logger: FastifyServerOptions["logger"]): FastifyServerOptions["logger"] {
  if (logger === undefined || logger === false) return false;
  const given = logger === true ? {} : logger;
  return { ...given, serializers: { ...given.serializers, req: loggedRequest } };
}

export interface AppOptions {
  dbPath?: string;
  db?: Db;
  accounts?: Accounts;
  states?: StatesStore;
  records?: Records;
  pool?: Pool;
  webDist?: string;
  publicOrigin?: string;
  apiPrefix?: string;
  webBase?: string;
  ward?: WardClientOptions;
  trustedProxies?: readonly string[];
  omdbApiKey?: string;
  omdb?: OmdbClient;
  posterFetch?: FetchLike;
  posterDir?: string;
  posterStore?: PosterStore;
  now?: () => number;
  logger?: FastifyServerOptions["logger"];
  server?: Pick<FastifyServerOptions, "connectionTimeout" | "requestTimeout" | "keepAliveTimeout" | "trustProxy">;
}

export interface Stores {
  accounts: Accounts;
  states: StatesStore;
  records: Records;
  pool: Pool;
  posterStore: PosterStore | undefined;
}

export function createStores(db: Db, options: AppOptions): Stores {
  return {
    accounts: options.accounts ?? openAccounts(db),
    states: options.states ?? createStatesStore(db, options.now),
    records:
      options.records ??
      createRecords({
        omdb: options.omdb ?? createOmdbClient({ apiKey: options.omdbApiKey }),
        cache: createRecordCache(db, options.now),
      }),
    pool: options.pool ?? createPool(db),
    posterStore:
      options.posterStore ??
      (options.posterDir === undefined ? undefined : createPosterStore({ dir: options.posterDir })),
  };
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const db = options.db ?? openDatabase(options.dbPath ?? ":memory:");
  const { accounts, states, records, pool, posterStore } = createStores(db, options);
  const apiPrefix = options.apiPrefix ?? API_PREFIX;
  const webBase = options.webBase ?? PAGE_PATH;
  const publicOrigin = options.publicOrigin ?? DEV_ORIGIN;
  const app = Fastify({
    ...options.server,
    logger: loggerSettings(options.logger),
    bodyLimit: BODY_LIMIT,
    rewriteUrl: (request) => stripApiPrefix(request.url ?? "/", apiPrefix),
  });
  app.addHook("onClose", async () => {
    db.close();
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(errorsPlugin);
  await app.register(authPlugin, {
    accounts,
    ward: options.ward,
    publicOrigin,
    apiPrefix,
    webBase,
    trustedProxies: options.trustedProxies ?? [],
  });

  await app.register(healthRoutes);
  await app.register(stateRoutes, {
    states,
    onUnrated: posterStore === undefined ? undefined : (imdbId) => posterStore.remove(imdbId),
  });
  await app.register(poolRoutes, { pool });
  await app.register(sourceRoutes, {
    records,
    posterFetch: options.posterFetch ?? globalThis.fetch,
    posterStore,
    seen: (imdbId) => states.ratedByAnyone(imdbId),
  });
  await app.register(titleRoutes, { pool, states, records });
  await app.register(cardRoutes, { db, records });
  await app.register(suggestionRoutes, { suggester: createSuggester(db, states), pool, records });
  await app.register(listRoutes, { states, pool, records });

  const webDist = options.webDist;
  const serving = webDist !== undefined && existsSync(webDist);
  if (serving) await app.register(fastifyStatic, { root: webDist, prefix: webBase });
  if (webBase !== "/") app.get("/", async (_request, reply) => reply.redirect(webBase));
  app.setNotFoundHandler((request, reply) => {
    const path = pathOf(request.url);
    if (serving && request.method === "GET" && webBase !== "/" && path === webBase.slice(0, -1))
      return reply.redirect(webBase);
    if (serving && (request.method === "GET" || request.method === "HEAD") && path.startsWith(webBase)) {
      return reply.sendFile("index.html");
    }
    return fail(reply, 404, { code: "not_found", message: `no route ${request.method} ${path}` });
  });

  return app;
}
