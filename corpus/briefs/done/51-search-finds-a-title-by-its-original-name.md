# Brief 51: Search finds a title by its original name too

**Depends on:** none. Briefs 50 (`corpus/wiki/data-model.md`) and 48 (`corpus/wiki/decisions.md`) touch the same wiki
pages: build one after the other.

**Builder:** Sonnet: one column, one more name in the search, and the import that fills it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day to a question of the improvements sweep. The code was read again
before filing. Line numbers are from that day.

## Context

A person who knows a film as "La vita è bella" will find it, although Lantern calls it "Life Is Beautiful".

Search knows only the name IMDb's site shows, which for a foreign film is usually the English one. The original name is
in the same file. The import skips it: the empty place between `title` and `isAdult` in
`server/src/features/pool/import.ts:146`. So a search for the original name finds nothing.

## Decisions

All settled. None is open.

- **Search looks in the original name as well, and nothing shows it.** This is the owner's answer, 2026-12-23. The
  decision "English only" (`corpus/wiki/decisions.md:44`) stays for everything a person reads, and gets a dated note
  about the search.
- **One new column, `search_original`.** It holds the original name in the form `search_title` has, through
  `normaliseTitle`. It is empty when both come out the same, which is so for most titles, so the database hardly grows.
- **A title is found when one of its two names holds every word.** The words aren't collected from both names together,
  because a word from each would find titles nobody means. A year at the end works with both names.
- **The order keeps its steps** (`server/src/features/pool/store.ts:91`): the same name, a name that starts with the
  words, a name that holds them all, the rest, each by votes. In each step either name counts. So "la casa de papel" puts
  the well-known series, whose original name it is, above a little-known film of that name.
- **Until the next import nothing changes.** The column starts empty and the search works as it does today. The owner
  imports the titles about once a month by hand, so the deploy asks for one import.
- **`PoolRow` and `POOL_COLUMNS` stay as they are.** No answer of the server has the original name.

## Files you OWN

- `server/src/db.ts`: one more migration at the end of `MIGRATIONS`
- `server/src/features/pool/import.ts`, `server/src/features/pool/import.test.ts`
- `server/src/features/pool/store.ts`, `server/src/features/pool/routes.test.ts`
- `server/src/testing.ts`: an optional `original` in `SeedTitle`
- `corpus/wiki/sources.md:21-28`, `corpus/wiki/titles.md` ("What it keeps", "Search"), `corpus/wiki/data-model.md:52`,
  `corpus/wiki/decisions.md:44`

## Files you must NOT touch

- `shared/`, `web/`, `server/src/features/pool/normalise.ts`, `server/src/features/pool/fixtures/`

## What to do

1. Before any change, time the search on a made-up pool of 65,000 titles, of which a third have another original name.
   Take the median of 300 searches. The script stays out of the repo.
2. Add the migration: `ALTER TABLE titles ADD COLUMN search_original TEXT NOT NULL DEFAULT ''`. The four that are there
   have shipped, so they stay as they are.
3. In the import read `originalTitle`, normalise it and keep it only when it differs from the normalised title. Copy the
   text with `own` (`import.ts:66`) before you keep anything of it: a piece of a line holds the whole block it was read
   in, and that once made the import take 665 MiB (`corpus/wiki/titles.md`, "Memory").
4. In `search` (`store.ts:72`) ask the conditions of each name and join the two with `OR`. Do the same in each step of
   the order.
5. Tests of the import, with the fixture's `tt0000003`, whose original name is "Le fabuleux destin": its row has it, and
   a title whose two names are the same has an empty one.
6. Tests of the search: found by the original name, with its accents and without; the answer has the shown title and not
   the original; one word from each name finds nothing; a year with the original name; the order between a shown and an
   original name that are the same, by votes; the kind still counts.
7. Time the search again, the same way. Update the wiki pages, with both numbers in `titles.md`.

## Acceptance

- The table `CASES` in `server/src/features/pool/routes.test.ts:102` passes unchanged, and so does the test of the order
  after it (`:146`).
- After an import of the fixtures, "fabuleux" finds `Amélie & "Friends", Part 2`.
- A database made before this brief opens, and searches as before until it is imported again. A test opens one with the
  first four migrations.
- Both medians are in the outcome. The new one is under 100 ms on 65,000 titles, which nobody notices while typing.
- `npm run check` exits 0. Deploy step: `node cli.ts lantern server` from the vps-deploy checkout, then the title import
  once, as in step 6 of `docs/owner-setup.md`. Both are the owner's.

## Outcome (2026-12-23)

Built in the commit ending in (brief 51): the column `search_original`, filled by the import, and a search that asks
each of the two names on its own.

On the same made-up pool of 65,000 titles, a third with another original name, the median of 300 searches was 24 ms
before and 43 ms after (three runs each in turn, on a busy machine; 39 to 48 ms after). The query was left as it is.

**Owner steps:** `node cli.ts lantern server` from the vps-deploy checkout, then the title import once, as in step 6 of
`docs/owner-setup.md`.
