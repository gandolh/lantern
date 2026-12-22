# Brief 44: Back returns to your place in the list

**Depends on:** briefs 37 and 40, and 41. They touch the same pages: build one after the other.

**Builder:** Opus: what a history entry remembers, over four pages.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

After looking at a title, Back opens the list at the same tab, filter and row.

Today it doesn't. `web/src/route.ts:75-83` scrolls to the top for a new page and restores nothing on the way back. The
tab, the kind and the rows from "Show more" live in the page and are gone with it (`web/src/ListPages.tsx:35`,
`web/src/ListPage.tsx:54,57`, `web/src/SearchPage.tsx:15`).

Measured in the built app on a 390 px phone screen:

- Ratings, "Good" tab, 40th row: Back opens "All" at the top.
- Ratings, "Show more" pressed, 70th row: Back opens the first 50 rows at the top.
- Watchlist and Search with "Series" chosen: Back opens "All" at the top.
- Suggestions, 20th tile: Back lands seven rows higher.

A list is where a person opens several titles in a row, so this costs a long scroll each time.

## Decisions

All settled. None is open.

- **The place is kept in the browser's history entry** (`history.state`): the tab, the kind, how many pages of rows
  were loaded and the scroll position. It isn't kept on the server or in `localStorage`, and the addresses stay as
  they are.
- **A tap on a tab of the navigation starts fresh,** at the top with "All", as today.
- **The list is read again on the way back,** with the same number of pages, then the page scrolls. A title that
  changed its verdict on its own page shows the new one, or is gone from a list it left.
- **The app sets the scroll position itself,** after the rows are drawn, with `history.scrollRestoration = "manual"`.
  The browser tries before they are there.
- **Replacing the address while someone types in Search keeps what the entry remembers.**

## Files you OWN

- `web/src/route.ts`, one new file for the hook, `web/src/ListPage.tsx`, `web/src/ListPages.tsx`,
  `web/src/SearchPage.tsx`, `web/src/SuggestionsPage.tsx`, their tests and one new file in `web/e2e/`

## Files you must NOT touch

- The server, `web/src/RatePage.tsx`, `web/src/useDeck.ts`

## What to do

1. Write a browser test with the five cases above. After Back it checks the tab, the filter and that the opened title
   is on screen.
2. Add a small hook that reads and writes one value of the entry, and use it for the tab, the kind and the number of
   pages.
3. Save the scroll position before leaving, and restore it once the rows are drawn.

## Acceptance

- The browser test passes on the phone size and the desktop size.
- A tap on the Ratings tab from a title page opens "All" at the top.
- `npm run check` exits 0. Deploy step: web only, the owner's.
