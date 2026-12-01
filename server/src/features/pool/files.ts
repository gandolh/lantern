import { createReadStream, existsSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { StringDecoder } from "node:string_decoder";
import { createGunzip } from "node:zlib";

export const IMDB_DATASETS = "https://datasets.imdbws.com";

export type DatasetName = "title.ratings" | "title.basics" | "title.crew";

export type DatasetSource = (name: DatasetName) => Promise<AsyncIterable<string>>;

async function* lines(stream: Readable): AsyncGenerator<string> {
  const decoder = new StringDecoder("utf8");
  let rest = "";
  for await (const chunk of stream) {
    const parts = (rest + decoder.write(chunk as Buffer)).split("\n");
    rest = parts.pop() ?? "";
    for (const line of parts) yield line.endsWith("\r") ? line.slice(0, -1) : line;
  }
  rest += decoder.end();
  if (rest !== "") yield rest;
}

export function httpDatasets(fetch: typeof globalThis.fetch = globalThis.fetch, base = IMDB_DATASETS): DatasetSource {
  return async (name) => {
    const url = `${base}/${name}.tsv.gz`;
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);
    const body = Readable.fromWeb(response.body);
    return lines(body.pipe(createGunzip()));
  };
}

export function localDatasets(dir: string): DatasetSource {
  return async (name) => {
    const gz = join(dir, `${name}.tsv.gz`);
    if (existsSync(gz)) return lines(createReadStream(gz).pipe(createGunzip()));
    const plain = join(dir, `${name}.tsv`);
    if (!existsSync(plain)) throw new Error(`${name}.tsv(.gz) is not in ${dir}`);
    return lines(createReadStream(plain));
  };
}
