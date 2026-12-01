import type { RecordCache } from "./cache.js";
import { readOmdb, type OmdbClient, type StoredRecord } from "./omdb.js";
import { singleFlight } from "./queue.js";

export interface Records {
  readonly status: { omdb: boolean };
  get(imdbId: string): Promise<StoredRecord | null>;
  cached(imdbId: string): StoredRecord | null | undefined;
  withPosters(imdbIds: readonly string[]): Set<string>;
}

export function createRecords({ omdb, cache }: { omdb: OmdbClient; cache: RecordCache }): Records {
  const flight = singleFlight<StoredRecord | null>();
  const cached = (imdbId: string): StoredRecord | null | undefined => {
    const hit = cache.get(imdbId);
    return hit === undefined ? undefined : hit.outcome === "found" ? hit.record : null;
  };
  return {
    get status() {
      return { omdb: omdb.enabled };
    },
    cached,
    withPosters: (imdbIds) => cache.withPosters(imdbIds),
    async get(imdbId) {
      const hit = cached(imdbId);
      if (hit !== undefined) return hit;
      return flight(imdbId, async () => {
        const reading = readOmdb(await omdb.byImdbId(imdbId), imdbId);
        cache.put(imdbId, reading);
        return reading.outcome === "found" ? reading.record : null;
      });
    },
  };
}
