import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { wardClientOptionsFromEnv, type WardClientOptions } from "../vendor/ward/ward-auth.js";

export const AUTH_ROUTE_PREFIX = "/auth";

export const WARD_CALLBACK_PATH = `${AUTH_ROUTE_PREFIX}/ward/callback`;

export const DEV_ORIGIN = "http://localhost:5180";

export function repoRoot(): string {
  return fileURLToPath(new URL("../../", import.meta.url));
}

export function loadEnvFile(path: string = `${repoRoot()}.env`): boolean {
  try {
    process.loadEnvFile(path);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return false;
  }
}

export function resolveDbPath(config: Pick<Config, "dbPath">): string {
  if (config.dbPath === ":memory:") return config.dbPath;
  return config.dbPath ? resolve(config.dbPath) : resolve(repoRoot(), "data/lantern.sqlite");
}

export interface SeedConfig {
  username: string | undefined;
  password: string | undefined;
}

export function loadSeedConfig(env: NodeJS.ProcessEnv = process.env): SeedConfig {
  return { username: env.SEED_USERNAME?.trim() || undefined, password: env.SEED_PASSWORD || undefined };
}

export interface Config {
  host: string;
  port: number;
  dbPath: string | undefined;
  publicOrigin: string;
  apiPrefix: string;
  webBase: string;
  ward: WardClientOptions | undefined;
  trustedProxies: string[];
  omdbApiKey: string | undefined;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  HOST: optional(z.string().trim()).transform((value) => value ?? "127.0.0.1"),
  PORT: optional(
    z.coerce.number<string>().int().min(1).max(65535, { message: "PORT must be a port number (1-65535)." }),
  ).transform((value) => value ?? 8810),
  LANTERN_DB: optional(z.string().trim()),
  OMDB_API_KEY: optional(
    z.string().trim().regex(/^\S+$/, { message: "OMDB_API_KEY must be one value with no spaces." }),
  ),
  PUBLIC_ORIGIN: optional(
    z.string().refine((value) => URL.canParse(value) && new URL(value).origin === value, {
      message: "PUBLIC_ORIGIN must be a bare origin such as https://example.com: no path and no trailing slash.",
    }),
  ).transform((value) => value ?? DEV_ORIGIN),
  LANTERN_API_PREFIX: optional(
    z.string().regex(/^\/[^\s?#]*[^/\s?#]$/, {
      message: "LANTERN_API_PREFIX must be a path such as /lantern-api: a leading slash and no trailing slash.",
    }),
  ).transform((value) => value ?? "/lantern-api"),
  LANTERN_BASE: optional(
    z.string().regex(/^\/([^\s?#]*\/)?$/, {
      message: "LANTERN_BASE must be a path such as /lantern/: a leading and a trailing slash.",
    }),
  ).transform((value) => value ?? "/lantern/"),
});

export function describeIssue(issue: z.core.$ZodIssue): string {
  const key = String(issue.path[0] ?? "");
  return issue.message.startsWith(key) ? issue.message : `${key}: ${issue.message}`;
}

function wardSettings(
  env: NodeJS.ProcessEnv,
  apiPrefix: string | undefined,
  problems: string[],
): WardClientOptions | undefined {
  let ward: WardClientOptions | undefined;
  try {
    ward = wardClientOptionsFromEnv(env);
  } catch (error) {
    problems.push(
      `${error instanceof Error ? error.message : String(error)}. Set all of them, or leave WARD_OIDC_ISSUER empty for local accounts only.`,
    );
    return undefined;
  }
  if (ward === undefined || apiPrefix === undefined) return ward;
  const expected = `${apiPrefix}${WARD_CALLBACK_PATH}`;
  if (!URL.canParse(ward.redirectUri) || new URL(ward.redirectUri).pathname !== expected) {
    problems.push(
      `WARD_OIDC_REDIRECT_URI must be the callback as the browser reaches it: the page's origin, then ${expected}.`,
    );
  }
  return ward;
}

function trustedProxies(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const problems: string[] = [];
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) problems.push(...parsed.error.issues.map(describeIssue));
  const ward = wardSettings(env, parsed.success ? parsed.data.LANTERN_API_PREFIX : undefined, problems);
  if (!parsed.success || problems.length > 0) throw new ConfigError(problems.join("\n"));
  const values = parsed.data;
  return {
    host: values.HOST,
    port: values.PORT,
    dbPath: values.LANTERN_DB,
    publicOrigin: values.PUBLIC_ORIGIN,
    apiPrefix: values.LANTERN_API_PREFIX,
    webBase: values.LANTERN_BASE,
    ward,
    trustedProxies: trustedProxies(env.AUTH_TRUSTED_PROXIES),
    omdbApiKey: values.OMDB_API_KEY,
  };
}
