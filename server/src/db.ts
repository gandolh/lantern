import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

export const MIGRATIONS: string[] = [
  `
  CREATE TABLE title_states (
    user_id TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
    tmdb_id INTEGER NOT NULL CHECK (tmdb_id > 0),
    state TEXT NOT NULL CHECK (state IN ('awful', 'meh', 'good', 'amazing', 'not_interested', 'want_to_watch')),
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, media_type, tmdb_id)
  ) WITHOUT ROWID;
  CREATE INDEX title_states_by_time ON title_states (user_id, updated_at DESC, media_type DESC, tmdb_id DESC);
  CREATE INDEX title_states_by_state ON title_states (user_id, state, updated_at DESC);
  CREATE TABLE card_skips (
    user_id TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
    tmdb_id INTEGER NOT NULL CHECK (tmdb_id > 0),
    skipped_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, media_type, tmdb_id)
  ) WITHOUT ROWID;
  `,
  `
  CREATE TABLE tmdb_cache (
    key TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );
  CREATE INDEX tmdb_cache_by_age ON tmdb_cache (fetched_at);
  CREATE TABLE omdb_cache (
    imdb_id TEXT PRIMARY KEY,
    outcome TEXT NOT NULL CHECK (outcome IN ('found', 'not_found')),
    body TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );
  `,
  `
  DROP TABLE title_states;
  DROP TABLE card_skips;
  DROP TABLE tmdb_cache;
  DROP TABLE omdb_cache;
  CREATE TABLE title_states (
    user_id TEXT NOT NULL,
    imdb_id TEXT NOT NULL CHECK (imdb_id GLOB 'tt[0-9]*'),
    state TEXT NOT NULL CHECK (state IN ('awful', 'meh', 'good', 'amazing', 'not_interested', 'want_to_watch')),
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, imdb_id)
  ) WITHOUT ROWID;
  CREATE INDEX title_states_by_time ON title_states (user_id, updated_at DESC, imdb_id DESC);
  CREATE INDEX title_states_by_state ON title_states (user_id, state, updated_at DESC);
  CREATE TABLE card_skips (
    user_id TEXT NOT NULL,
    imdb_id TEXT NOT NULL CHECK (imdb_id GLOB 'tt[0-9]*'),
    skipped_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, imdb_id)
  ) WITHOUT ROWID;
  CREATE TABLE omdb_records (
    imdb_id TEXT PRIMARY KEY,
    outcome TEXT NOT NULL CHECK (outcome IN ('found', 'not_found')),
    body TEXT NOT NULL,
    poster INTEGER NOT NULL DEFAULT 0,
    fetched_at INTEGER NOT NULL
  );
  `,
  `
  CREATE TABLE titles (
    imdb_id TEXT PRIMARY KEY CHECK (imdb_id GLOB 'tt[0-9]*'),
    kind TEXT NOT NULL CHECK (kind IN ('movie', 'series')),
    imdb_type TEXT NOT NULL,
    title TEXT NOT NULL,
    search_title TEXT NOT NULL,
    start_year INTEGER,
    end_year INTEGER,
    runtime INTEGER,
    genres TEXT NOT NULL DEFAULT '',
    rating REAL NOT NULL,
    votes INTEGER NOT NULL,
    directors TEXT NOT NULL DEFAULT '',
    writers TEXT NOT NULL DEFAULT ''
  ) WITHOUT ROWID;
  CREATE INDEX titles_by_votes ON titles (votes DESC);
  CREATE INDEX titles_by_kind ON titles (kind, votes DESC);
  CREATE TABLE pool_imports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    imported_at INTEGER NOT NULL,
    min_votes INTEGER NOT NULL,
    movies INTEGER NOT NULL,
    series INTEGER NOT NULL,
    took_ms INTEGER NOT NULL
  );
  `,
  `
  ALTER TABLE titles ADD COLUMN search_original TEXT NOT NULL DEFAULT '';
  `,
];

function migrate(db: Db, migrations: readonly string[]): void {
  const current = db.pragma("user_version", { simple: true }) as number;
  if (current > migrations.length) {
    throw new Error(`the database is at schema ${current}, newer than this server knows (${migrations.length})`);
  }
  for (const [offset, sql] of migrations.slice(current).entries()) {
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${current + offset + 1}`);
    })();
  }
}

export function openDatabase(path: string, migrations: readonly string[] = MIGRATIONS): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db, migrations);
  return db;
}
