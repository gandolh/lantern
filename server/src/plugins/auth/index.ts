import type { ErrorBody } from "@lantern/shared";
import type { FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import {
  createWardClient,
  sameOrigin,
  wardAuth,
  type Accounts,
  type WardClientOptions,
} from "../../../vendor/ward/ward-auth.js";
import { AUTH_ROUTE_PREFIX } from "../../config.js";
import { fail } from "../errors.js";
import { USER_ROLE } from "./accounts.js";

export const SESSION_COOKIE = "lantern_session";

const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const UNAUTHORIZED = "sign in to Lantern first";

export function isUnder(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function pathOf(url: string): string {
  return url.split("?")[0] ?? url;
}

const GUARDED_PREFIXES: readonly string[] = ["/v1", AUTH_ROUTE_PREFIX];

function guardedPath(request: FastifyRequest): string {
  const route = request.routeOptions.url;
  if (route !== undefined && GUARDED_PREFIXES.some((prefix) => isUnder(route, prefix))) return route;
  return pathOf(request.url);
}

export function currentUserId(request: FastifyRequest): string {
  const auth = request.auth;
  if (auth === null) throw new Error("a route ran without a session");
  return auth.user.id;
}

export interface AuthOptions {
  accounts: Accounts;
  ward: WardClientOptions | undefined;
  publicOrigin: string;
  apiPrefix: string;
  webBase: string;
  trustedProxies: readonly string[];
}

export const authPlugin = fp<AuthOptions>(
  async (app, options) => {
    const { accounts, publicOrigin, apiPrefix, webBase } = options;
    const ward = options.ward && (await createWardClient(options.ward));
    await app.register(wardAuth, {
      accounts,
      cookieName: SESSION_COOKIE,
      cookiePath: apiPrefix,
      publicOrigin,
      routePrefix: AUTH_ROUTE_PREFIX,
      publicRoutes: ["GET /v1/health"],
      allowRename: false,
      isPublic: (request) => {
        const path = guardedPath(request);
        if (isUnder(path, "/v1") || isUnder(path, AUTH_ROUTE_PREFIX)) return false;
        return true;
      },
      trustedProxies: options.trustedProxies,
      ...(ward && {
        ward: {
          client: ward,
          loginPath: `${webBase}login`,
          settingsPath: `${webBase}account`,
          afterSignInPath: webBase,
          roleFor: () => USER_ROLE,
        },
      }),
    });

    app.addHook("onSend", async (request, reply, payload) => {
      if (reply.statusCode !== 401 || typeof payload !== "string" || !isUnder(guardedPath(request), "/v1")) {
        return payload;
      }
      let body: unknown;
      try {
        body = JSON.parse(payload);
      } catch {
        return payload;
      }
      if (typeof body !== "object" || body === null || !("error" in body) || "code" in body) return payload;
      const refused: ErrorBody = { code: "unauthorized", message: UNAUTHORIZED };
      return JSON.stringify(refused);
    });

    app.addHook("onRequest", async (request, reply) => {
      if (!WRITES.has(request.method) || !isUnder(guardedPath(request), "/v1")) return;
      if (sameOrigin(request, publicOrigin)) return;
      return fail(reply, 403, { code: "cross_site", message: "open Lantern from its own address" });
    });
  },
  { name: "lantern-auth" },
);
