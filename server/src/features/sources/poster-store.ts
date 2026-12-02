import { randomBytes } from "node:crypto";
import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

export const STORED_SIZES = ["thumb", "normal"] as const;
export type StoredSize = (typeof STORED_SIZES)[number];

export const POSTER_STORE_CAP_BYTES = 150 * 1024 * 1024;

export interface StoredPoster {
  bytes: Buffer;
  etag: string;
}

export interface PosterStore {
  readonly capBytes: number;
  get(imdbId: string, size: StoredSize): StoredPoster | undefined;
  put(imdbId: string, pair: Record<StoredSize, Buffer>): boolean;
  remove(imdbId: string): void;
  usedBytes(): number;
}

const IMDB_ID = /^tt\d{7,10}$/;

function errno(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException).code;
}

function sizeOf(path: string): number {
  try {
    return statSync(path).size;
  } catch (error) {
    if (errno(error) === "ENOENT") return 0;
    throw error;
  }
}

function discard(path: string): void {
  try {
    unlinkSync(path);
  } catch {
    return;
  }
}

function unlinkIfThere(path: string): void {
  try {
    unlinkSync(path);
  } catch (error) {
    if (errno(error) !== "ENOENT") throw error;
  }
}

export function createPosterStore({
  dir,
  capBytes = POSTER_STORE_CAP_BYTES,
}: {
  dir: string;
  capBytes?: number;
}): PosterStore {
  let used: number | undefined;

  const fileOf = (imdbId: string, size: StoredSize): string => {
    if (!IMDB_ID.test(imdbId)) throw new Error(`not an IMDb id: ${imdbId}`);
    return join(dir, `${imdbId}.${size}.jpg`);
  };

  function scan(): number {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      if (errno(error) === "ENOENT") return 0;
      throw error;
    }
    return entries.filter((entry) => entry.isFile()).reduce((sum, entry) => sum + sizeOf(join(dir, entry.name)), 0);
  }

  function usedBytes(): number {
    used ??= scan();
    return used;
  }

  return {
    capBytes,
    usedBytes,

    get(imdbId, size) {
      let fd: number;
      try {
        fd = openSync(fileOf(imdbId, size), "r");
      } catch (error) {
        if (errno(error) === "ENOENT") return undefined;
        throw error;
      }
      try {
        const info = fstatSync(fd);
        return {
          bytes: readFileSync(fd),
          etag: `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`,
        };
      } finally {
        closeSync(fd);
      }
    },

    put(imdbId, pair) {
      if (usedBytes() >= capBytes) return false;
      mkdirSync(dir, { recursive: true });
      const suffix = `.${randomBytes(6).toString("hex")}.tmp`;
      const files = STORED_SIZES.map((size) => ({ final: fileOf(imdbId, size), bytes: pair[size] }));
      const before = files.reduce((sum, file) => sum + sizeOf(file.final), 0);
      try {
        for (const file of files) writeFileSync(file.final + suffix, file.bytes);
        for (const file of files) renameSync(file.final + suffix, file.final);
      } catch (error) {
        for (const file of files) {
          discard(file.final + suffix);
          discard(file.final);
        }
        used = undefined;
        throw error;
      }
      used = usedBytes() - before + files.reduce((sum, file) => sum + file.bytes.byteLength, 0);
      return true;
    },

    remove(imdbId) {
      let freed = 0;
      for (const size of STORED_SIZES) {
        const path = fileOf(imdbId, size);
        freed += sizeOf(path);
        unlinkIfThere(path);
      }
      if (used !== undefined) used = Math.max(0, used - freed);
    },
  };
}
