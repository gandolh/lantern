# Brief 40: The Search tab clears the search

**Depends on:** none.

**Builder:** Sonnet: two small repairs in two pages.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

A tap on the Search tab opens an empty search. And when "Show more" fails, the list says so.

1. `web/src/SearchPage.tsx:14,22-26` keeps the typed words in its own state. With `dune` open, a tap on the tab goes
   to the empty search, and 250 ms later the page's timer sees that its words differ from the address and goes back to
   `dune`.
2. `web/src/ListPage.tsx:83` answers a failed "Show more" with nothing: the button gets its label back.

Both were traced in the code and not run.

## Decisions

All settled. None is open.

- **When the address changes from outside, the field takes its words** and the timer doesn't run. While someone types,
  the address follows the field, as today.
- **A failed "Show more" shows one line above the button**, and the button tries again.

## Files you OWN

- `web/src/SearchPage.tsx`, `web/src/ListPage.tsx` and their tests

## Files you must NOT touch

- `web/src/Shell.tsx`

## What to do

1. Write a test for each, with a fake clock for the first.
2. Repair them.

## Acceptance

- After a tap on the tab the field is empty and stays empty. The browser's Back button brings `dune` back.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as written, in the commit ending in "(brief 40)".

- `SearchPage.tsx` compares the address's words with the last ones it showed, and takes the new ones while it renders, so
  the timer never sees the old words. While someone types, the field keeps what was typed, trailing spaces included.
- `ListPage.tsx` shows "Couldn’t load more. Try again." above "Show more", only on the list it failed on.
- `SearchPage.test.tsx` is new and `ListPage.test.tsx` has one more test. The three tests for the two faults failed
  before the repair.
- Not walked in a browser. Web only deploy.
