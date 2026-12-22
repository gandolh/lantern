import {
  RATINGS,
  TITLE_STATES,
  type StateCountsResponse,
  type StateFilter,
  type StateRow,
  type TitleKind,
  type TitleState,
} from "@lantern/shared";
import type { Db } from "../../db.js";

export interface ListOptions {
  state?: StateFilter;
  kind?: TitleKind;
  limit: number;
  cursor?: string;
}

export interface StatesStore {
  get(userId: string, imdbId: string): StateRow | undefined;
  set(userId: string, imdbId: string, state: TitleState): StateRow;
  clear(userId: string, imdbId: string): boolean;
  list(userId: string, options: ListOptions): { rows: StateRow[]; next: string | null };
  counts(userId: string): StateCountsResponse["counts"];
  statesOf(userId: string, imdbIds: readonly string[]): Map<string, TitleState>;
  allStated(userId: string): Map<string, TitleState>;
  /** Takes the title's state away, and answers whether it had one. */
  skip(userId: string, imdbId: string): boolean;
  unskip(userId: string, imdbId: string): boolean;
  skipped(userId: string): Set<string>;
  ratedByAnyone(imdbId: string): boolean;
}

const COLUMNS = "imdb_id AS imdbId, state, updated_at AS updatedAt";

const BATCH = 300;

const cursorOf = (row: StateRow): string => `${row.updatedAt}.${row.imdbId}`;

function parseCursor(cursor: string): [number, string] {
  const dot = cursor.indexOf(".");
  return [Number(cursor.slice(0, dot)), cursor.slice(dot + 1)];
}

export function createStatesStore(db: Db, now: () => number = Date.now): StatesStore {
  const selectOne = db.prepare<[string, string], StateRow>(
    `SELECT ${COLUMNS} FROM title_states WHERE user_id = ? AND imdb_id = ?`,
  );
  const upsert = db.prepare<[string, string, string, number]>(`
    INSERT INTO title_states (user_id, imdb_id, state, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, imdb_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`);
  const deleteOne = db.prepare<[string, string]>("DELETE FROM title_states WHERE user_id = ? AND imdb_id = ?");
  const insertSkip = db.prepare<[string, string, number]>(
    "INSERT OR IGNORE INTO card_skips (user_id, imdb_id, skipped_at) VALUES (?, ?, ?)",
  );
  const deleteSkip = db.prepare<[string, string]>("DELETE FROM card_skips WHERE user_id = ? AND imdb_id = ?");
  const selectSkipped = db.prepare<[string], { imdbId: string }>(
    "SELECT imdb_id AS imdbId FROM card_skips WHERE user_id = ?",
  );
  const selectAll = db.prepare<[string], StateRow>(`SELECT ${COLUMNS} FROM title_states WHERE user_id = ?`);
  const selectRated = db.prepare<string[], { found: 1 }>(
    `SELECT 1 AS found FROM title_states WHERE imdb_id = ? AND state IN (${RATINGS.map(() => "?").join(", ")}) LIMIT 1`,
  );
  const selectCounts = db.prepare<[string], { state: TitleState; n: number }>(
    "SELECT state, count(*) AS n FROM title_states WHERE user_id = ? GROUP BY state",
  );

  const set = db.transaction((userId: string, imdbId: string, state: TitleState): StateRow => {
    const updatedAt = now();
    upsert.run(userId, imdbId, state, updatedAt);
    deleteSkip.run(userId, imdbId);
    return { imdbId, state, updatedAt };
  });

  // A card can still have a state here: its Undo failed, or it was set on another device.
  const skip = db.transaction((userId: string, imdbId: string): boolean => {
    insertSkip.run(userId, imdbId, now());
    return deleteOne.run(userId, imdbId).changes > 0;
  });

  return {
    get: (userId, imdbId) => selectOne.get(userId, imdbId),
    set: (userId, imdbId, state) => set(userId, imdbId, state),
    clear: (userId, imdbId) => deleteOne.run(userId, imdbId).changes > 0,

    list(userId, { state, kind, limit, cursor }) {
      const where = ["user_id = ?"];
      const params: (string | number)[] = [userId];
      if (state === "rated") {
        where.push(`state IN (${RATINGS.map(() => "?").join(", ")})`);
        params.push(...RATINGS);
      } else if (state !== undefined) {
        where.push("state = ?");
        params.push(state);
      }
      if (kind !== undefined) {
        where.push("imdb_id IN (SELECT imdb_id FROM titles WHERE kind = ?)");
        params.push(kind);
      }
      if (cursor !== undefined) {
        where.push("(updated_at, imdb_id) < (?, ?)");
        params.push(...parseCursor(cursor));
      }
      const rows = db
        .prepare<(string | number)[], StateRow>(
          `SELECT ${COLUMNS} FROM title_states WHERE ${where.join(" AND ")} ORDER BY updated_at DESC, imdb_id DESC LIMIT ?`,
        )
        .all(...params, limit + 1);
      const page = rows.slice(0, limit);
      const last = page[page.length - 1];
      return { rows: page, next: rows.length > limit && last !== undefined ? cursorOf(last) : null };
    },

    counts(userId) {
      const counts = Object.fromEntries(TITLE_STATES.map((state) => [state, 0])) as StateCountsResponse["counts"];
      for (const { state, n } of selectCounts.all(userId)) counts[state] = n;
      return counts;
    },

    statesOf(userId, imdbIds) {
      const found = new Map<string, TitleState>();
      for (let start = 0; start < imdbIds.length; start += BATCH) {
        const batch = imdbIds.slice(start, start + BATCH);
        const rows = db
          .prepare<string[], StateRow>(
            `SELECT ${COLUMNS} FROM title_states WHERE user_id = ? AND imdb_id IN (${batch.map(() => "?").join(", ")})`,
          )
          .all(userId, ...batch);
        for (const row of rows) found.set(row.imdbId, row.state);
      }
      return found;
    },

    allStated: (userId) => new Map(selectAll.all(userId).map((row) => [row.imdbId, row.state])),
    skip: (userId, imdbId) => skip(userId, imdbId),
    unskip: (userId, imdbId) => deleteSkip.run(userId, imdbId).changes > 0,
    skipped: (userId) => new Set(selectSkipped.all(userId).map((row) => row.imdbId)),
    ratedByAnyone: (imdbId) => selectRated.get(imdbId, ...RATINGS) !== undefined,
  };
}
