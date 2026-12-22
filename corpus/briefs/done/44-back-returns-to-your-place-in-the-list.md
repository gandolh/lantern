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

## Outcome (2026-12-22)

Built as written, in the commit ending in "(brief 44)". The hook is `useEntry` in the new `web/src/useEntry.ts`; how it
works is in [the web app page](../../wiki/web-app.md), "Going back to a list".

- **What an entry holds:** `tab`, `kind`, `pages` and `y`. Never titles or ratings.
- **An entry written by an older version** holds nothing, so it opens as a fresh page: All, the first rows, the top. The
  same goes for each value the page doesn't know.
- **A list that has become shorter** shows all it has, and the page stops at its bottom when the place is past the end.
- **Suggestions** asks for a new list, without the `exclude` of the visit before. A title with a verdict stays away. A title
  skipped in the deck comes round again: a skip is saved nowhere, and an entry holds no titles.
- A reload keeps the place too. So does a jump over two entries with the same address (Ratings, a title, Ratings).
- If one of the pages can't be loaded again, the list says so, and "Try again" loads them all and then scrolls.
- `/rate`, the account page and a title page have no hook. They are scrolled on the next frame, and land where
  the browser put them before (measured on a title page and on `/rate`).

`web/e2e/back.spec.ts` has the five cases and three more, at 390 and 1280 px: all 16 failed on the page before and pass
now. `useEntry.test.tsx` covers the same in the gate. The browser stand-in in `web/e2e/fixtures.ts` honours `exclude`.

**Owner step:** `node cli.ts lantern deploy` from the vps-deploy checkout (web only).
