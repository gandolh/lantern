import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MIGRATIONS, openDatabase, type Db } from "../../db.js";
import { createStatesStore } from "../states/index.js";
import { fakeFetch } from "../../testing/sources.js";
import { httpDatasets, localDatasets, type DatasetName, type DatasetSource } from "./files.js";
import { DatasetFormatError, importPool } from "./import.js";
import { normaliseTitle } from "./normalise.js";
import { createPool } from "./store.js";

const FIXTURES = new URL("./fixtures/", import.meta.url);
const fixtures = localDatasets(new URL(".", FIXTURES).pathname);

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
});
afterEach(() => {
  db.close();
});

/** The fixtures with each line of a file rewritten, or left out where the edit answers undefined. */
function changed(edits: Partial<Record<DatasetName, (line: string) => string | undefined>>): DatasetSource {
  return async (name) => {
    const source = await fixtures(name);
    const edit = edits[name] ?? ((line: string) => line);
    return (async function* () {
      for await (const line of source) {
        const edited = edit(line);
        if (edited !== undefined) yield edited;
      }
    })();
  };
}

describe("the import", () => {
  it("keeps films and series, not adult, with enough votes, and joins their crew", async () => {
    const report = await importPool({ db, datasets: fixtures, minVotes: 1000, now: () => 42 });
    const pool = createPool(db);
    const ids = (db.prepare("SELECT imdb_id AS id FROM titles ORDER BY imdb_id").all() as { id: string }[]).map(
      (row) => row.id,
    );
    expect(ids).toEqual(["tt0000003", "tt0000005", "tt0111161", "tt0944947", "tt1375666"]);
    expect(report).toMatchObject({ minVotes: 1000, movies: 3, series: 2 });
    expect(pool.info()).toEqual({ titles: 5, movies: 3, series: 2, importedAt: 42, minVotes: 1000 });

    expect(pool.get("tt0944947")).toEqual({
      imdbId: "tt0944947",
      kind: "series",
      imdbType: "tvSeries",
      title: "Game of Thrones",
      startYear: 2011,
      endYear: 2019,
      runtime: 57,
      genres: "Action,Adventure,Drama",
      rating: 9.2,
      votes: 2400000,
      directors: "nm0851930,nm0638354",
      writers: "nm1125275,nm1888967",
    });
    expect(pool.get("tt0000003")).toMatchObject({
      kind: "movie",
      title: 'Amélie & "Friends", Part 2',
      startYear: null,
      runtime: null,
      genres: "",
      directors: "",
    });
    expect(pool.get("tt0000005")).toMatchObject({ kind: "series", writers: "nm0000002" });
  });

  it("keeps the original name for search, only where it differs from the shown one", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const original = (id: string) => db.prepare("SELECT search_original AS name FROM titles WHERE imdb_id = ?").get(id);
    expect(original("tt0000003")).toEqual({ name: "le fabuleux destin" });
    expect(original("tt1375666")).toEqual({ name: "" });
    expect(
      createPool(db)
        .search("fabuleux", { limit: 30 })
        .map((row) => row.title),
    ).toEqual(['Amélie & "Friends", Part 2']);
  });

  it("opens a database from before the original names and searches it as before until the next import", async () => {
    const folder = mkdtempSync(join(tmpdir(), "lantern-pool-"));
    const path = join(folder, "lantern.sqlite");
    const before = openDatabase(path, MIGRATIONS.slice(0, 4));
    before.exec(`INSERT INTO titles (imdb_id, kind, imdb_type, title, search_title, rating, votes)
      VALUES ('tt0000003', 'movie', 'tvMovie', 'Amélie', 'amelie', 6.1, 1500)`);
    before.close();
    const after = openDatabase(path);
    const found = (q: string) =>
      createPool(after)
        .search(q, { limit: 30 })
        .map((row) => row.imdbId);
    try {
      expect(found("amelie")).toEqual(["tt0000003"]);
      expect(found("fabuleux")).toEqual([]);
      await importPool({ db: after, datasets: fixtures, minVotes: 1000 });
      expect(found("fabuleux")).toEqual(["tt0000003"]);
    } finally {
      after.close();
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("counts at each threshold, for judging the default", async () => {
    const report = await importPool({ db, datasets: fixtures, minVotes: 1000 });
    expect(report.atThreshold).toEqual([
      { minVotes: 500, movies: 4, series: 2 },
      { minVotes: 1000, movies: 3, series: 2 },
      { minVotes: 2000, movies: 2, series: 2 },
      { minVotes: 5000, movies: 2, series: 2 },
    ]);
  });

  it("replaces the pool on a re-run and never touches the states", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const states = createStatesStore(db);
    states.set("user-1", "tt1375666", "amazing");
    states.set("user-1", "tt9999999", "good");
    await importPool({ db, datasets: fixtures, minVotes: 5000 });
    expect(createPool(db).info()).toMatchObject({ titles: 4, movies: 2, series: 2, minVotes: 5000 });
    expect(createPool(db).get("tt0000003")).toBeUndefined();
    expect(Object.fromEntries(states.allStated("user-1"))).toEqual({ tt1375666: "amazing", tt9999999: "good" });
  });

  it("keeps a title with a state, with the new numbers, or its old row when the files drop it", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const pool = createPool(db);
    const dropped = pool.get("tt0000005");
    const states = createStatesStore(db);
    states.set("user-1", "tt0111161", "good");
    states.set("user-2", "tt0000005", "not_interested");
    states.set("user-1", "tt0000003", "want_to_watch");
    states.skip("user-1", "tt1375666");

    const next = changed({
      "title.ratings": (line) => {
        if (line.startsWith("tt0111161\t")) return "tt0111161\t9.0\t900";
        if (line.startsWith("tt1375666\t")) return "tt1375666\t8.8\t900";
        if (line.startsWith("tt0000003\t")) return "tt0000003\t6.1\t90";
        return line.startsWith("tt0000005\t") ? undefined : line;
      },
      "title.basics": (line) => (line.startsWith("tt0000005\t") ? undefined : line),
    });
    const report = await importPool({ db, datasets: next, minVotes: 2000, now: () => 43 });

    expect(pool.get("tt0111161")).toMatchObject({ rating: 9.0, votes: 900, directors: "nm0001104" });
    expect(pool.get("tt0000005")).toEqual(dropped);
    expect(pool.get("tt0000003")).toMatchObject({ votes: 90 });
    expect(pool.get("tt1375666")).toBeUndefined();
    expect(report).toMatchObject({ movies: 2, series: 2 });
    expect(pool.info()).toEqual({ titles: 4, movies: 2, series: 2, importedAt: 43, minVotes: 2000 });
    expect(report.atThreshold.slice(0, 2)).toEqual([
      { minVotes: 500, movies: 3, series: 1 },
      { minVotes: 1000, movies: 0, series: 1 },
    ]);
  });

  it("names and skips a line whose vote count can't be read, for a title with a state too", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const pool = createPool(db);
    const before = pool.get("tt0111161");
    createStatesStore(db).set("user-1", "tt0111161", "good");

    const next = changed({
      "title.ratings": (line) => {
        if (line.startsWith("tt0111161\t")) return "tt0111161\t9.0\t\\N";
        if (line.startsWith("tt0000003\t")) return "tt0000003\t6.1";
        return line.startsWith("tt1375666\t") ? "tt1375666\t8.8\t2,600,000" : line;
      },
    });
    const lines: string[] = [];
    await importPool({ db, datasets: next, minVotes: 1000, log: (line) => lines.push(line) });

    expect(pool.get("tt0111161")).toEqual(before);
    expect(pool.get("tt1375666")).toBeUndefined();
    expect(pool.get("tt0944947")).toBeDefined();
    const named = lines.filter((line) => line.includes("skipped"));
    expect(named).toHaveLength(3);
    expect(named.find((line) => line.includes("tt1375666"))).toContain('(votes "2,600,000")');
    expect(named.some((line) => line.includes("tt0111161"))).toBe(true);
    expect(named.some((line) => line.includes("tt0000003"))).toBe(true);
  });

  it("names and skips a line whose rating can't be read, and imports the rest", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const pool = createPool(db);
    const before = pool.get("tt0111161");
    createStatesStore(db).set("user-1", "tt0111161", "good");

    const next = changed({
      "title.ratings": (line) => {
        if (line.startsWith("tt0111161\t")) return "tt0111161\t\\N\t3000001";
        if (line.startsWith("tt1375666\t")) return "tt1375666\t8,8\t2600000";
        return line.startsWith("tt0944947\t") ? "tt0944947\t9.4\t2500000" : line;
      },
    });
    const lines: string[] = [];
    await importPool({ db, datasets: next, minVotes: 1000, log: (line) => lines.push(line) });

    expect(pool.get("tt0944947")).toMatchObject({ rating: 9.4, votes: 2500000 });
    expect(pool.get("tt0111161")).toEqual(before);
    expect(pool.get("tt1375666")).toBeUndefined();
    const named = lines.filter((line) => line.includes("skipped"));
    expect(named).toHaveLength(2);
    expect(named[0]).toContain("tt0111161");
    expect(named[1]).toContain('tt1375666 (rating "8,8")');
  });

  /** The fixtures' ratings, with this many more lines after them. */
  function withLines(count: number, line: (id: string) => string): DatasetSource {
    return async (name) => {
      const source = await fixtures(name);
      if (name !== "title.ratings") return source;
      return (async function* () {
        yield* source;
        for (let n = 0; n < count; n++) yield line(`tt${String(5_000_000 + n)}`);
      })();
    };
  }

  it.each([
    ["ratings", (id: string) => `${id}\t8,8\t5000`],
    ["vote counts", (id: string) => `${id}\t8.8\t5,000`],
  ])("puts up with 100 unreadable %s and stops at the next, with the old pool whole", async (_, line) => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    await importPool({ db, datasets: withLines(100, line), minVotes: 2000 });
    expect(createPool(db).info()).toMatchObject({ titles: 4, minVotes: 2000 });

    const stopped = importPool({ db, datasets: withLines(101, line), minVotes: 5000 });
    await expect(stopped).rejects.toBeInstanceOf(DatasetFormatError);
    expect(createPool(db).info()).toMatchObject({ titles: 4, minVotes: 2000 });
  });

  it.each([
    ["under the vote limit", (id: string) => `${id}\t8,8\t499`],
    ["without an IMDb id", (id: string) => `${id.replace("tt", "nm")}\t8.8\t5,000`],
  ])("neither names nor counts unreadable lines %s", async (_, line) => {
    const lines: string[] = [];
    await importPool({ db, datasets: withLines(200, line), minVotes: 1000, log: (text) => lines.push(text) });
    expect(createPool(db).info().titles).toBe(5);
    expect(lines.filter((text) => text.includes("skipped"))).toEqual([]);
  });

  it("keeps the old pool whole when a write fails halfway", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000, now: () => 42 });
    createStatesStore(db).set("user-1", "tt0111161", "good");
    const all = () => db.prepare("SELECT * FROM titles ORDER BY imdb_id").all();
    const before = all();
    db.exec(`
      CREATE TRIGGER full_disk BEFORE INSERT ON titles WHEN NEW.imdb_id = 'tt1375666'
      BEGIN SELECT RAISE(ABORT, 'the disk is full'); END`);

    await expect(importPool({ db, datasets: fixtures, minVotes: 5000 })).rejects.toThrow("the disk is full");

    expect(all()).toEqual(before);
    expect(createPool(db).info()).toMatchObject({ titles: 5, importedAt: 42, minVotes: 1000 });
  });

  it("leaves the old pool whole when a file is wrong", async () => {
    await importPool({ db, datasets: fixtures, minVotes: 1000 });
    const broken: DatasetSource = async (name: DatasetName) =>
      name === "title.crew"
        ? (async function* () {
            yield "tconst\tdirectors";
          })()
        : fixtures(name);
    await expect(importPool({ db, datasets: broken, minVotes: 1 })).rejects.toBeInstanceOf(DatasetFormatError);
    expect(createPool(db).info().titles).toBe(5);
  });

  it("streams gzipped files over HTTP", async () => {
    const fetch = fakeFetch((url) => {
      const name = url.pathname.slice(1).replace(/\.tsv\.gz$/, "");
      return new Response(gzipSync(readFileSync(new URL(`${name}.tsv`, FIXTURES))));
    });
    await importPool({ db, datasets: httpDatasets(fetch), minVotes: 1000 });
    expect(fetch.calls.map((call) => call.url.href)).toEqual([
      "https://datasets.imdbws.com/title.ratings.tsv.gz",
      "https://datasets.imdbws.com/title.basics.tsv.gz",
      "https://datasets.imdbws.com/title.crew.tsv.gz",
    ]);
    expect(createPool(db).info().titles).toBe(5);
  });
});

describe("normaliseTitle", () => {
  it("drops accents, case and punctuation", () => {
    expect(normaliseTitle('Amélie & "Friends", Part 2')).toBe("amelie and friends part 2");
    expect(normaliseTitle("Spider-Man: No Way Home")).toBe("spider man no way home");
    expect(normaliseTitle("  WALL·E ")).toBe("wall e");
  });
});
