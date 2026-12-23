# Brief 49: Undo in the Suggestions grid

**Depends on:** none.

**Builder:** Sonnet: one page, with a line that exists on another one.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day to a question of the improvements sweep. The code was read again
before filing. Line numbers are from that day.

## Context

A wrong tap in the Suggestions grid can be taken back.

The first tap on a verdict saves it and takes the tile away: `choose` in `web/src/SuggestionGrid.tsx:52-63` saves and
calls `onGone`, and `web/src/SuggestionsPage.tsx:101` puts the title in `gone`. After that the person has to find the
title on the Ratings page or in the watchlist to change it. The deck has Undo and the lists have it
(`web/src/ListPage.tsx:229-248`). Only the grid doesn't.

## Decisions

All settled. None is open.

- **The grid gets the line the Ratings page has**, in the same place and the same words: `Copper Kitchen is now good.`
  and the link `Undo`. When it fails: `Couldn’t undo. Try again.` This is the owner's answer, 2026-12-23.
- **The line becomes one component that both pages use**, `web/src/UndoLine.tsx`, so the words can't come apart. The
  Ratings page looks and works as before.
- **One Undo, for the last change**, as on the Ratings page. The next verdict takes its place.
- **Undo saves "no verdict".** The server suggests only titles without one, so there is nothing older to put back.
- **The tile comes back to its place.** If the page asked for new titles meanwhile, because all the tiles were gone, the
  new answer doesn't have it. Then it comes back as the first tile, because it must be on the screen for the person who
  asked for it.
- **A second press while an Undo is on its way does nothing.**
- **A newer verdict wins over an Undo that is still on its way.** When that Undo has worked its tile comes back, and
  when it has failed its tile stays away, which is what the server has. In both cases the newer line stays as it is.
- **The line goes away with a switch to the deck and with another kind.** The deck has its own Undo. The page is made
  new for each kind (`web/src/App.tsx`), so only the switch needs code.
- **No `Z` key in the grid.** The lists have none either.

## Files you OWN

- `web/src/UndoLine.tsx` (new), `web/src/ListPage.tsx`: the line only
- `web/src/SuggestionGrid.tsx`, `web/src/SuggestionsPage.tsx`
- `web/src/SuggestionGrid.test.tsx`: new tests
- `corpus/wiki/web-app.md`: the paragraph about `gone` (`:17-23`) and the bullet about the undo notice (`:104`)

## Files you must NOT touch

- `web/src/useDeck.ts`, `web/src/SuggestionDeck.tsx`, `server/`, `shared/`

## What to do

1. Move the line out of `ListPage.tsx` into `UndoLine`, with the title, the verdict it has now (or none), whether the
   Undo failed, and what to do on a press. Move the classes and the icon with it.
2. In the grid, give `onGone` the whole suggestion and the verdict.
3. In `SuggestionsPage` keep the last change of the grid. Show `UndoLine` above the grid while the view is the grid,
   also when the grid is empty, loading or shows "Nothing left to suggest".
4. Undo calls `saveState` with `null`. When that worked, take the title out of `gone`. Keep the suggestion in a list of
   its own, which is drawn before the answer's titles and leaves out those the answer has.
5. "Nothing left to suggest" (`SuggestionsPage.tsx:33`) and the request for more (`:35`) must count the tiles that are on
   the screen, so a returned tile is seen after the server's empty answer.
6. Tests: the line with its words, the tile back in its place and the delete sent, a failed Undo that is tried again, two
   verdicts and one Undo, two quick presses that send one delete, the last tile undone after "Nothing left to suggest",
   and no line in the deck.

## Acceptance

- Rate the second tile "Good": the line names it. Press Undo: the tile is second again, and the title has no verdict on
  the server.
- `web/src/ListPage.test.tsx`, `web/src/SuggestionsPage.test.tsx`, the tests `SuggestionGrid.test.tsx` has today and
  `web/e2e/suggestions.spec.ts` pass unchanged.
- Screenshots of the line above the grid at 1280x800 and 390x844, in light and in dark, next to the Ratings page's: the
  same line, and no scrolling to the side.
- `npm run check` exits 0. Deploy step: `node cli.ts lantern deploy` from the vps-deploy checkout (web only), the
  owner's.

## Outcome (2026-12-23)

Built in the commit ending in (brief 49). `UndoLine` is the line of both pages, and the grid keeps its last change in
`SuggestionsPage`. When an Undo works and the focus is on the line, the returned tile's title takes the focus. The
tests answer each save by hand, in every order of an older Undo and a newer verdict.

Walked in Chrome against a throwaway server with invented titles, at 1280x800 and 390x844, light and dark: the second
tile rated "Good", the line, Undo, the tile second again and no "good" in the counts. The line looks the same as the
Ratings page's and nothing scrolls sideways. `web/e2e/suggestions.spec.ts` passes unchanged.

**Owner steps:** `node cli.ts lantern deploy` from the vps-deploy checkout.
