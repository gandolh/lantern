import type { PoolInfo, PoolTitle, TitleKind } from "@lantern/shared";
import type { Db } from "../../db.js";
import { normaliseTitle } from "./normalise.js";

export interface PoolRow {
  imdbId: string;
  kind: TitleKind;
  imdbType: string;
  title: string;
  startYear: number | null;
  endYear: number | null;
  runtime: number | null;
  genres: string;
  rating: number;
  votes: number;
  directors: string;
  writers: string;
}

export const POOL_COLUMNS = `imdb_id AS imdbId, kind, imdb_type AS imdbType, title, start_year AS startYear, end_year AS endYear,
  runtime, genres, rating, votes, directors, writers`;

export function toPoolTitle(row: PoolRow): PoolTitle {
  return {
    imdbId: row.imdbId,
    kind: row.kind,
    imdbType: row.imdbType,
    title: row.title,
    year: row.startYear,
    endYear: row.endYear,
    runtime: row.runtime,
    genres: row.genres === "" ? [] : row.genres.split(","),
    rating: row.rating,
    votes: row.votes,
  };
}

export interface Pool {
  info(): PoolInfo;
  get(imdbId: string): PoolRow | undefined;
  getMany(imdbIds: readonly string[]): Map<string, PoolRow>;
  search(query: string, options: { kind?: TitleKind; limit: number }): PoolRow[];
}

const BATCH = 300;

const either = (conditions: readonly string[]): string => `(${conditions.map((one) => `(${one})`).join(" OR ")})`;

/** The shown name and the original one, as `normaliseTitle` writes them. The second is "" where they are the same. */
const NAMES = ["search_title", "search_original"] as const;
const YEAR = /^(1[89]|20)\d\d$/;

export function createPool(db: Db): Pool {
  const counts = db.prepare<[], { kind: TitleKind; n: number }>("SELECT kind, count(*) AS n FROM titles GROUP BY kind");
  const last = db.prepare<[], { importedAt: number; minVotes: number }>(
    "SELECT imported_at AS importedAt, min_votes AS minVotes FROM pool_imports ORDER BY id DESC LIMIT 1",
  );
  const one = db.prepare<[string], PoolRow>(`SELECT ${POOL_COLUMNS} FROM titles WHERE imdb_id = ?`);
  return {
    info() {
      const byKind = Object.fromEntries(counts.all().map((row) => [row.kind, row.n]));
      const movies = byKind.movie ?? 0;
      const series = byKind.series ?? 0;
      const run = last.get();
      return {
        titles: movies + series,
        movies,
        series,
        importedAt: run?.importedAt ?? null,
        minVotes: run?.minVotes ?? null,
      };
    },
    get: (imdbId) => one.get(imdbId),
    search(query, { kind, limit }) {
      const normalised = normaliseTitle(query);
      const words = normalised.split(" ").filter((word) => word !== "");
      if (words.length === 0) return [];
      // The words are letters and digits only, so nothing in them is a wildcard to LIKE.
      const patterns = words.map((word) => `%${word}%`);
      const lastWord = words.at(-1) ?? "";
      const year = words.length > 1 && YEAR.test(lastWord) ? Number(lastWord) : null;
      // A name is asked for every word on its own: a word from each name would find titles nobody means.
      // "schindler s list" without its spaces holds every word of the title and "schindlers" too.
      const holds = NAMES.map((name) => {
        const holdsWord = `replace(${name}, ' ', '') LIKE ?`;
        return [...words.slice(1).map(() => holdsWord), `(${holdsWord} OR start_year = ?)`].join(" AND ");
      });
      const where = [either(holds)];
      const params: (string | number | null)[] = NAMES.flatMap(() => [...patterns, year]);
      if (kind !== undefined) {
        where.push("kind = ?");
        params.push(kind);
      }
      const same = either(NAMES.map((name) => `${name} = ?`));
      const starts = either(NAMES.map((name) => `${name} LIKE ?`));
      const wholeWords = either(NAMES.map((name) => words.map(() => `${name} LIKE ?`).join(" AND ")));
      return db
        .prepare<(string | number | null)[], PoolRow>(
          `SELECT ${POOL_COLUMNS} FROM titles WHERE ${where.join(" AND ")}
           ORDER BY ${same} DESC, ${starts} DESC, ${wholeWords} DESC, votes DESC LIMIT ?`,
        )
        .all(
          ...params,
          ...NAMES.map(() => normalised),
          ...NAMES.map(() => `${normalised}%`),
          ...NAMES.flatMap(() => patterns),
          limit,
        );
    },
    getMany(imdbIds) {
      const found = new Map<string, PoolRow>();
      for (let start = 0; start < imdbIds.length; start += BATCH) {
        const batch = imdbIds.slice(start, start + BATCH);
        for (const row of db
          .prepare<string[], PoolRow>(
            `SELECT ${POOL_COLUMNS} FROM titles WHERE imdb_id IN (${batch.map(() => "?").join(", ")})`,
          )
          .all(...batch)) {
          found.set(row.imdbId, row);
        }
      }
      return found;
    },
  };
}
