# Brief 37: Undo on the Ratings page brings back the last rating

**Depends on:** none.

**Builder:** Sonnet: one value kept in one place.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

On the Ratings page, Undo puts a title back the way it was just before the last change.

`web/src/ListPage.tsx:87-101` restores `row.state`, which is the rating the row had when the list was loaded. A change
that keeps the row in the list isn't written back to the row. So with "All" shown: rate a film from good to amazing,
then take it off the list and press Undo. It comes back as good.

## Decisions

All settled. None is open.

- **The page keeps the current rating of each row** and updates it after every saved change. Undo uses that value.
- **Undo still covers one step**, as today.

## Files you OWN

- `web/src/ListPage.tsx` and its test

## Files you must NOT touch

- `web/src/StatePicker.tsx`, the server

## What to do

1. Write the test with the three steps above.
2. Record the state before each change, and restore that one.

## Acceptance

- Undo saves "amazing" in that test, and the row shows it.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built in the commit ending in (brief 37). The Ratings and Watchlist lists keep the verdict saved last for each row. Undo restores it, and a row that comes back shows it. The new test fails when Undo restores the loaded rating.

**Owner steps:** `node cli.ts lantern deploy` from the vps-deploy checkout (web only).
