import type { TitleKind } from "@lantern/shared";
import type { Db } from "../../db.js";
import type { DatasetName, DatasetSource } from "./files.js";
import { normaliseTitle } from "./normalise.js";

export const DEFAULT_MIN_VOTES = 1000;
export const REPORT_THRESHOLDS = [500, 1000, 2000, 5000] as const;

/** A few lines with no readable rating or vote count are strays. More than this many mean the file has changed. */
const MAX_UNREADABLE_LINES = 100;

export const KINDS: Readonly<Record<string, TitleKind>> = {
  movie: "movie",
  tvMovie: "movie",
  tvSeries: "series",
  tvMiniSeries: "series",
};

const HEADERS: Record<DatasetName, string> = {
  "title.ratings": "tconst\taverageRating\tnumVotes",
  "title.basics": "tconst\ttitleType\tprimaryTitle\toriginalTitle\tisAdult\tstartYear\tendYear\truntimeMinutes\tgenres",
  "title.crew": "tconst\tdirectors\twriters",
};

export class DatasetFormatError extends Error {
  override readonly name = "DatasetFormatError";
}

interface Kept {
  imdbId: string;
  kind: TitleKind;
  imdbType: string;
  title: string;
  /** The original name as search reads it, or "" where that is the shown one too. */
  searchOriginal: string;
  startYear: number | null;
  endYear: number | null;
  runtime: number | null;
  genres: string;
  rating: number;
  votes: number;
  directors: string;
  writers: string;
}

export interface ImportReport {
  minVotes: number;
  movies: number;
  series: number;
  atThreshold: { minVotes: number; movies: number; series: number }[];
  tookMs: number;
}

export interface ImportOptions {
  db: Db;
  datasets: DatasetSource;
  minVotes?: number;
  now?: () => number;
  log?: (line: string) => void;
}

/**
 * A copy of a string that holds nothing else alive. A field split out of a
 * line is, to V8, a slice of the whole chunk the line was read in; keeping
 * one title kept its 64 KB chunk, and keeping one title in fifty kept nearly
 * all of `title.basics` (over 600 MB). Kept fields are copied.
 */
function own(text: string): string {
  return Buffer.from(text, "utf8").toString("utf8");
}

const value = (field: string | undefined): string | null =>
  field === undefined || field === "\\N" || field === "" ? null : field;

function year(field: string | undefined): number | null {
  const v = value(field);
  return v !== null && /^\d{4}$/.test(v) ? Number(v) : null;
}

function ids(field: string | undefined): string {
  const v = value(field);
  return v === null
    ? ""
    : v
        .split(",")
        .filter((id) => /^nm\d{7,10}$/.test(id))
        .join(",");
}

async function* rows(datasets: DatasetSource, name: DatasetName): AsyncGenerator<string[]> {
  let header = true;
  for await (const line of await datasets(name)) {
    if (header) {
      if (line.replace(/^\uFEFF/, "") !== HEADERS[name])
        throw new DatasetFormatError(`${name} has an unexpected header; IMDb may have changed its layout`);
      header = false;
      continue;
    }
    if (line !== "") yield line.split("\t");
  }
  if (header) throw new DatasetFormatError(`${name} is empty`);
}

export async function importPool({
  db,
  datasets,
  minVotes = DEFAULT_MIN_VOTES,
  now = Date.now,
  log = () => undefined,
}: ImportOptions): Promise<ImportReport> {
  const started = performance.now();
  const floor = Math.min(minVotes, ...REPORT_THRESHOLDS);
  // A rating, "not interested" or "want to watch" from any account keeps a title in the pool.
  // A skipped card is not among them.
  const stated = new Set(
    (db.prepare("SELECT DISTINCT imdb_id AS imdbId FROM title_states").all() as { imdbId: string }[]).map(
      (row) => row.imdbId,
    ),
  );

  const ratings = new Map<string, { rating: number; votes: number }>();
  let unreadable = 0;
  const skipLine = (id: string, what: string): void => {
    if (++unreadable > MAX_UNREADABLE_LINES)
      throw new DatasetFormatError(
        `title.ratings has more than ${MAX_UNREADABLE_LINES} lines whose rating or votes can't be read; IMDb may have changed its layout`,
      );
    log(`title.ratings: skipped ${id} (${what})`);
  };
  for await (const [id, rating, votes = ""] of rows(datasets, "title.ratings")) {
    if (id === undefined || !/^tt\d{7,10}$/.test(id)) continue;
    if (!/^\d+$/.test(votes)) {
      skipLine(id, `votes "${votes}"`);
      continue;
    }
    const n = Number(votes);
    if (n < floor && !stated.has(id)) continue;
    if (rating === undefined || !/^\d+(\.\d+)?$/.test(rating)) {
      skipLine(id, `rating "${rating}"`);
      continue;
    }
    ratings.set(own(id), { rating: Number(rating), votes: n });
  }
  log(`title.ratings: ${ratings.size} titles with ${floor} votes or more`);

  const kept = new Map<string, Kept>();
  const atThreshold = REPORT_THRESHOLDS.map((threshold) => ({ minVotes: threshold, movies: 0, series: 0 }));
  for await (const [id, type, title, originalTitle, isAdult, start, end, runtime, genres] of rows(
    datasets,
    "title.basics",
  )) {
    if (id === undefined || type === undefined) continue;
    const rated = ratings.get(id);
    const kind = KINDS[type];
    if (!rated || !kind || isAdult !== "0" || !title) continue;
    for (const count of atThreshold) if (rated.votes >= count.minVotes) count[kind === "movie" ? "movies" : "series"]++;
    if (rated.votes < minVotes && !stated.has(id)) continue;
    const minutes = value(runtime);
    const imdbId = own(id);
    const original = normaliseTitle(value(originalTitle) ?? "");
    kept.set(imdbId, {
      imdbId,
      kind,
      imdbType: own(type),
      title: own(title),
      searchOriginal: original === normaliseTitle(title) ? "" : own(original),
      startYear: year(start),
      endYear: year(end),
      runtime: minutes !== null && /^\d{1,5}$/.test(minutes) ? Number(minutes) : null,
      genres: own(value(genres) ?? ""),
      rating: rated.rating,
      votes: rated.votes,
      directors: "",
      writers: "",
    });
  }
  ratings.clear();
  log(`title.basics: ${kept.size} films and series kept`);

  for await (const [id, directors, writers] of rows(datasets, "title.crew")) {
    const title = id === undefined ? undefined : kept.get(id);
    if (!title) continue;
    title.directors = ids(directors);
    title.writers = ids(writers);
  }
  log("title.crew: directors and writers joined");

  const tookMs = Math.round(performance.now() - started);
  // A title with a state that the files no longer carry as a film or a series is not in `kept`, and
  // the delete spares it: its row stays as the last import left it.
  const insert = db.prepare(`
    INSERT OR REPLACE INTO titles (imdb_id, kind, imdb_type, title, search_title, search_original, start_year, end_year, runtime, genres, rating, votes, directors, writers)
    VALUES (@imdbId, @kind, @imdbType, @title, @searchTitle, @searchOriginal, @startYear, @endYear, @runtime, @genres, @rating, @votes, @directors, @writers)`);
  const { movies, series } = db.transaction(() => {
    db.exec("DELETE FROM titles WHERE imdb_id NOT IN (SELECT imdb_id FROM title_states)");
    for (const title of kept.values()) insert.run({ ...title, searchTitle: normaliseTitle(title.title) });
    const counts = db
      .prepare(
        "SELECT count(*) FILTER (WHERE kind = 'movie') AS movies, count(*) FILTER (WHERE kind = 'series') AS series FROM titles",
      )
      .get() as { movies: number; series: number };
    db.prepare("INSERT INTO pool_imports (imported_at, min_votes, movies, series, took_ms) VALUES (?, ?, ?, ?, ?)").run(
      now(),
      minVotes,
      counts.movies,
      counts.series,
      tookMs,
    );
    return counts;
  })();
  return { minVotes, movies, series, atThreshold, tookMs };
}
