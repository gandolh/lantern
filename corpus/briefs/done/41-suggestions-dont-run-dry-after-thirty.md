# Brief 41: Suggestions don't run dry after thirty

**Depends on:** none. Brief 39 also touches `web/src/useDeck.ts` and `web/src/SuggestionDeck.tsx`: build one after the
other.

**Builder:** Opus: one query parameter, and the page's rule for when the list is really at its end.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Suggestions shows thirty titles and then says there is nothing left, while the server still has many more.

The page asks for the best thirty (`web/src/SuggestionsPage.tsx:96`). In the deck, a skip saves nothing, so the server
doesn't know about it. After thirty skips the deck asks again (`web/src/SuggestionsPage.tsx:40-43`), gets the same
thirty, filters them all out and stops for good (`web/src/useDeck.ts:59-79`). In the grid the page never asks again:
when the last tile gets a verdict, the list is empty (`web/src/SuggestionsPage.tsx:81-83`). Both then say "Nothing
left to suggest from what you rated. Rate a few more."

Run against the built app with a full-size made-up list: after 30 skips the message shows while the server still has
224 titles to suggest, and after 30 verdicts in the grid it shows while the server has 194.

## Decisions

All settled. None is open.

- **`GET /v1/suggestions` takes `exclude`,** a comma-separated list of IMDb ids, as `GET /v1/cards` does, with room
  for 200. The server leaves those titles out before it ranks.
- **The deck sends the titles skipped in this visit.** Skipping still saves nothing. With more than 200 skips it sends
  the newest 200.
- **The grid asks again when none of its loaded tiles is left.** Titles with a verdict are already left out by the
  server.
- **"Nothing left to suggest" shows only after the server answered with an empty list.**
- **Thirty at a time stays,** and so do the order and the reasons.

## Files you OWN

- `shared/src/pool.ts`, `server/src/features/suggestions/`, `web/src/SuggestionsPage.tsx`, `web/src/useDeck.ts`,
  `web/src/SuggestionDeck.tsx`, `web/src/SuggestionGrid.tsx` and their tests

## Files you must NOT touch

- `server/src/features/suggestions/score.ts`, the cards routes

## What to do

1. Write a server test: with the first thirty ids in `exclude`, the answer holds the next ones and none of the thirty.
   Another kind of value in `exclude` gets a 400.
2. Write a page test for the deck and one for the grid with a server that has 45 titles to suggest.
3. Add the parameter, send it from the deck, and let the grid ask again.

## Acceptance

- In the deck test the 31st card shows after 30 skips, and the message shows after 45. Undo still brings back a
  skipped card.
- In the grid test 15 new tiles show after 30 verdicts, and the message shows after 45.
- `npm run check` exits 0. Deploy step: server and web, the owner's.

## Outcome (2026-12-22)

Built as written, in the commit ending in "(brief 41)".

- `exclude` takes 1 to 200 IMDb ids, comma-separated (`MAX_EXCLUDED_SUGGESTIONS` in `shared/src/pool.ts`). Anything
  else is a 400.
- The deck names its held cards and those with a save on its way (`deal` in `useDeck.ts` hands them over), then the
  skips of this visit, then the titles with a verdict from this visit, each newest first, up to 200. The page filters
  nothing itself any more, so an empty deck means an empty answer.
- The grid names the titles with a verdict too. The server leaves most of them out by itself, but not one the deck
  saved a moment ago whose request is still on its way.
- After more than 200 skips in one visit the oldest skipped titles come round again. That follows from sending the
  newest 200.
- While the grid asks again it shows the loading tiles. If that fails, it says so with "Try again".
- `useDeck.ts` and `SuggestionGrid.tsx` needed no change.

`SuggestionsPage.test.tsx` is new: a stand-in server with 45 titles for the deck and for the grid, and one with 230 for
the limit of 200. Two older tests had a server that suggested rated titles again; theirs now leaves them out.

**Owner step:** `node cli.ts lantern all` from the vps-deploy checkout. The server and the page go together: the old
server answers the new page's `exclude` with a 400.
