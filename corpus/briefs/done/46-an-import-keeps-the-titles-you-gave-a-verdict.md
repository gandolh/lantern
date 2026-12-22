# Brief 46: An import keeps the titles you gave a verdict

**Depends on:** none.

**Builder:** Sonnet: one condition in the import, one step before the delete, and tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A new import of IMDb's files never takes away a title you rated, marked or put on the watchlist.

An import replaces the whole list with the titles above the vote limit
(`server/src/features/pool/import.ts:125,160-162`). It keeps the verdicts, but a title can leave the list: its votes
fall under the limit, the import runs with a higher `--min-votes`, or IMDb drops its id. Its verdict then stops
working in four places:

- It no longer counts for suggestions (`server/src/features/suggestions/service.ts:56-60`).
- Its row loses its name when OMDb was never asked about it, and shows `tt0000008`
  (`server/src/features/lists/routes.ts:21-34`).
- The Films and Series filters leave it out, while the counts still include it
  (`server/src/features/states/store.ts:89-92`).
- Its own page has no title data and shows no verdict.

All four were seen with made-up titles.

## Decisions

All settled. None is open.

- **A title with a verdict from any account stays in the list,** also under the vote limit, with the new numbers from
  IMDb's files.
- **If IMDb's files no longer have it as a film or a series,** the row from the last import stays as it was.
- **A skipped card isn't a verdict** and gives no title a place.
- **The counts the import prints and stores include the kept titles.** The table per threshold doesn't change.
- **"No longer in Lantern's list" stays** for titles that left before this change. The next import brings back those
  that IMDb's files still have.

## Files you OWN

- `server/src/features/pool/import.ts`, `server/src/features/pool/import.test.ts`

## Files you must NOT touch

- The states store, the lists routes, the threshold itself

## What to do

1. Write tests: a rated title that falls to 900 votes, one that is missing from the new files, and one on the
   watchlist with `--min-votes 2000`.
2. Read the ids with a verdict at the start, use them in the condition, and carry the old rows over inside the
   transaction.
3. Add a test for the promise that is untested today: when a write fails halfway, the old list is still whole. The
   import's tests still passed with the transaction taken out.

## Acceptance

- The first and third titles are in the list with their new votes, and the second with its old row. An unrated title
  with 900 votes isn't.
- After the failed write the list is the same as before.
- `npm run check` exits 0. Deploy step: server only, the owner's. It works from the next import on.

## Outcome (2026-12-22)

Built in the commit ending in (brief 46). The import reads the ids with a state at its start and keeps them whatever their votes. The delete spares every title with a state and the insert replaces what the files still have, so a title the files drop keeps its old row. The counts come from the table. New tests cover the kept titles and a write that fails halfway (the second fails with the transaction removed). A trial of two imports on a small database gave: rated and refused titles at their new 900 votes, the waiting one with its old row, the skipped one and the one with no state gone.

**Owner steps:** `node cli.ts lantern server` from the vps-deploy checkout; it works from the next import on.
