import { dirname, join, resolve } from "node:path";
import closeWithGrace from "close-with-grace";
import { buildApp } from "./app.js";
import { ConfigError, loadConfig, loadEnvFile, repoRoot, resolveDbPath, type Config } from "./config.js";

loadEnvFile();

let config: Config;
try {
  config = loadConfig();
} catch (err) {
  if (!(err instanceof ConfigError)) throw err;
  console.error(`Lantern cannot start:\n${err.message}`);
  process.exit(1);
}

const dbPath = resolveDbPath(config);

const CONNECTION_TIMEOUT_MS = 45_000;
const REQUEST_TIMEOUT_MS = 30_000;
const KEEP_ALIVE_TIMEOUT_MS = 125_000;

const app = await buildApp({
  dbPath,
  posterDir: dbPath === ":memory:" ? undefined : join(dirname(dbPath), "posters"),
  webDist: resolve(repoRoot(), "web/dist"),
  publicOrigin: config.publicOrigin,
  apiPrefix: config.apiPrefix,
  webBase: config.webBase,
  ward: config.ward,
  trustedProxies: config.trustedProxies,
  omdbApiKey: config.omdbApiKey,
  logger: true,
  server: {
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    requestTimeout: REQUEST_TIMEOUT_MS,
    keepAliveTimeout: KEEP_ALIVE_TIMEOUT_MS,
    trustProxy: ["loopback", ...config.trustedProxies],
  },
});
app.log.info(`database: ${dbPath}`);
app.log.info(
  config.omdbApiKey === undefined ? "OMDB_API_KEY is not set: no posters, plots or scores" : "OMDb key: set",
);
app.log.info(
  config.ward ? "Sign in with Ward is on" : "WARD_OIDC_ISSUER is not set: local accounts only, no Sign in with Ward",
);

closeWithGrace({ delay: 10_000, logger: app.log }, async ({ signal, err }) => {
  if (err) app.log.error({ err }, "closing after an uncaught error");
  else app.log.info(`closing on ${signal ?? "request"}`);
  await app.close();
});

try {
  await app.listen({ host: config.host, port: config.port });
} catch (err) {
  app.log.error({ err }, `Lantern cannot listen on ${config.host}:${config.port}`);
  process.exit(1);
}
