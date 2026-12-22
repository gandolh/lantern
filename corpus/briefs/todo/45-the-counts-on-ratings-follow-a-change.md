# Brief 45: The counts on Ratings follow a change

**Depends on:** briefs 37 and 40, which touch `web/src/ListPage.tsx`: build one after the other.

**Builder:** Sonnet: one source for the counts.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

The numbers on the Ratings tabs are right after you change a rating on that page.

`web/src/ListPage.tsx:174-179` reads the counts once per tab, and a change on the page doesn't update them. With 20
ratings, one changed to awful and one moved to the watchlist, the tabs still say All 20, Awful 0, Good 10, Amazing 10.
The server has 19, 1, 9 and 9. They stay wrong until another tab is opened.

To get the counts the page also asks for the whole list a second time, although the first answer already holds them.

## Decisions

All settled. None is open.

- **The counts come from the list's own answer.** The second request goes away.
- **A saved change moves the numbers at once:** one less for the old verdict and one more for the new one. Undo moves
  them back.
- **While another tab loads, the last known numbers stay,** as today.

## Files you OWN

- `web/src/ListPage.tsx`, `web/src/ListPages.tsx` and their tests

## Files you must NOT touch

- `web/src/StatePicker.tsx`, the server

## What to do

1. Write the test with the two changes above, and one that counts the requests when the page opens.
2. Move the counts to the page and hand the list a way to report its answer and its changes.

## Acceptance

- After the two changes the tabs say All 19, Awful 1, Good 9 and Amazing 9. After Undo they show the state before the
  last change.
- Opening the page asks for the ratings list once.
- `npm run check` exits 0. Deploy step: web only, the owner's.
