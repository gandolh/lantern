import type { PosterSize } from "@lantern/shared";
import type { FastifyBaseLogger } from "fastify";
import type { FetchLike } from "./http.js";
import { POSTER_HOSTS } from "./omdb.js";
import type { PosterStore, StoredPoster, StoredSize } from "./poster-store.js";
import { singleFlight } from "./queue.js";

export const MAX_POSTER_BYTES = 5 * 1024 * 1024;
export const POSTER_TIMEOUT_MS = 10_000;
export const POSTER_CACHE_CONTROL = "private, max-age=2592000, immutable";
export const STORED_POSTER_CACHE_CONTROL = "private, max-age=31536000, immutable";
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const MODIFIERS: Record<PosterSize, string> = { thumb: "QL60_SX200_", normal: "QL50_SX400_", large: "SX760" };

export function posterUrlFor(url: string, size: PosterSize): string {
  return url.replace(/\._V1_[^/]*\.(jpg|png)$/, `._V1_${MODIFIERS[size]}.$1`);
}

type PosterResult = { ok: true; type: string; bytes: Buffer } | { ok: false; status: 404 | 502; reason: string };

async function fetchPoster(fetch: FetchLike, url: string, timeoutMs = POSTER_TIMEOUT_MS): Promise<PosterResult> {
  const target = new URL(url);
  if (target.protocol !== "https:" || !POSTER_HOSTS.has(target.hostname))
    return { ok: false, status: 404, reason: "not an allowed poster host" };
  let response: Response;
  try {
    response = await fetch(target, { redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return { ok: false, status: 502, reason: "the poster host didn't answer" };
  }
  if (response.status === 404) return { ok: false, status: 404, reason: "no such poster" };
  if (!response.ok) return { ok: false, status: 502, reason: `the poster host answered ${response.status}` };
  const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!TYPES.has(type)) return { ok: false, status: 502, reason: "the poster host sent something that isn't an image" };
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_POSTER_BYTES)
    return { ok: false, status: 502, reason: "the poster is too large" };
  if (!response.body) return { ok: false, status: 502, reason: "the poster is empty" };
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for await (const chunk of response.body) {
      total += chunk.byteLength;
      if (total > MAX_POSTER_BYTES) return { ok: false, status: 502, reason: "the poster is too large" };
      chunks.push(Buffer.from(chunk));
    }
  } catch {
    return { ok: false, status: 502, reason: "the poster stopped halfway" };
  }
  return { ok: true, type, bytes: Buffer.concat(chunks) };
}

type PosterAnswer =
  | { ok: true; type: string; bytes: Buffer; cacheControl: string; etag?: string }
  | { ok: false; status: 404 | 502; reason: string };

type Log = Pick<FastifyBaseLogger, "warn">;

export interface Posters {
  answer(imdbId: string, url: string, size: PosterSize, log: Log): Promise<PosterAnswer>;
}

type Fetched = Record<StoredSize, PosterResult> & { kept: boolean };

const passOn = (result: PosterResult): PosterAnswer =>
  result.ok ? { ...result, cacheControl: POSTER_CACHE_CONTROL } : result;

const fromStore = (poster: StoredPoster): PosterAnswer => ({
  ok: true,
  type: "image/jpeg",
  bytes: poster.bytes,
  cacheControl: STORED_POSTER_CACHE_CONTROL,
  etag: poster.etag,
});

export function createPosters({
  fetch,
  store,
  seen,
}: {
  fetch: FetchLike;
  store?: PosterStore;
  seen: (imdbId: string) => boolean;
}): Posters {
  const flight = singleFlight<Fetched>();
  let fullNoted = false;

  const noteFull = (log: Log): void => {
    if (fullNoted) return;
    fullNoted = true;
    log.warn("the poster folder has reached its cap: posters of rated titles are fetched each time, not stored");
  };

  async function fetchSized(url: string, size: PosterSize): Promise<PosterResult> {
    const sized = posterUrlFor(url, size);
    const poster = await fetchPoster(fetch, sized);
    return poster.ok || sized === url ? poster : fetchPoster(fetch, url);
  }

  async function fetchAndKeep(keeper: PosterStore, imdbId: string, url: string, log: Log): Promise<Fetched> {
    const [thumb, normal] = await Promise.all([
      fetchPoster(fetch, posterUrlFor(url, "thumb")),
      fetchPoster(fetch, posterUrlFor(url, "normal")),
    ]);
    const fetched: Fetched = { thumb, normal, kept: false };
    if (!fetched.thumb.ok || !fetched.normal.ok) return fetched;
    if (fetched.thumb.type !== "image/jpeg" || fetched.normal.type !== "image/jpeg") return fetched;
    if (!seen(imdbId)) return fetched;
    try {
      fetched.kept = keeper.put(imdbId, { thumb: fetched.thumb.bytes, normal: fetched.normal.bytes });
      if (!fetched.kept) noteFull(log);
    } catch (error) {
      log.warn({ err: error, imdbId }, "a poster could not be stored; the next request tries again");
    }
    return fetched;
  }

  return {
    async answer(imdbId, url, size, log) {
      const kept: StoredSize = size === "thumb" ? "thumb" : "normal";
      if (store === undefined || posterUrlFor(url, kept) === url) return passOn(await fetchSized(url, size));
      const read = (): StoredPoster | undefined => {
        try {
          return store.get(imdbId, kept);
        } catch (error) {
          log.warn({ err: error, imdbId }, "a stored poster could not be read; fetching it instead");
          return undefined;
        }
      };
      const hit = read();
      if (hit) return fromStore(hit);
      if (!seen(imdbId)) return passOn(await fetchSized(url, size));
      let full: boolean;
      try {
        full = store.usedBytes() >= store.capBytes;
      } catch (error) {
        log.warn({ err: error }, "the poster folder could not be measured; this poster is fetched, not stored");
        return passOn(await fetchSized(url, size));
      }
      if (full) {
        noteFull(log);
        return passOn(await fetchSized(url, size));
      }
      const fetched = await flight(imdbId, () => fetchAndKeep(store, imdbId, url, log));
      const stored = fetched.kept ? read() : undefined;
      if (stored) return fromStore(stored);
      const poster = fetched[kept];
      return poster.ok ? passOn(poster) : passOn(await fetchSized(url, size));
    },
  };
}
