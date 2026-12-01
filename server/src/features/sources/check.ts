import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ConfigError, loadConfig, loadEnvFile, repoRoot } from "../../config.js";
import { createOmdbClient, forPage, readOmdb } from "./omdb.js";
import { record } from "./read.js";

loadEnvFile();

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const saveAt = args.indexOf("--save");
  const saveDir = saveAt > -1 ? resolve(args[saveAt + 1] ?? "") : undefined;
  if (saveDir !== undefined && saveDir.startsWith(resolve(repoRoot())))
    throw new Error("--save must point outside the repository");
  const imdbId = args.find((arg, i) => /^tt\d{7,10}$/.test(arg) && args[i - 1] !== "--save") ?? "tt1375666";

  const config = loadConfig();
  if (config.omdbApiKey === undefined) throw new Error("Set OMDB_API_KEY in .env first.");
  const answer = await createOmdbClient({ apiKey: config.omdbApiKey }).byImdbId(imdbId);
  if (saveDir !== undefined) {
    mkdirSync(saveDir, { recursive: true });
    writeFileSync(join(saveDir, `omdb-${imdbId}.json`), `${JSON.stringify(answer, null, 2)}\n`);
  }
  console.log(
    `OMDb ${imdbId}: ${Object.keys(record(answer) ?? {})
      .sort()
      .join(", ")}`,
  );
  const reading = readOmdb(answer, imdbId);
  console.log(
    JSON.stringify(
      reading.outcome === "found"
        ? {
            ...forPage(reading.record),
            posterHost: reading.record.posterUrl && new URL(reading.record.posterUrl).hostname,
          }
        : reading,
      null,
      2,
    ),
  );
  console.log("1 real call.");
}

main().catch((err: unknown) => {
  console.error(
    err instanceof ConfigError ? `Settings: ${err.message}` : err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
