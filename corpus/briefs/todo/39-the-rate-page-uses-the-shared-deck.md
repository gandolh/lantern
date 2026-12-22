# Brief 39: The Rate page uses the shared deck

**Depends on:** none.

**Builder:** Opus: two copies that already differ in small ways.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Lantern has one hook for a deck of cards you swipe. The Rate page is the last place with its own copy.

`web/src/RatePage.tsx:35-168` repeats `web/src/useDeck.ts:45-150`: the queue, loading more, swiping, undo, the keys
and the messages when a save fails. The record lookup in `RatePage.tsx` also exists in
`web/src/SuggestionDeck.tsx:40-52`. A fix in one doesn't reach the other. What only the Rate page has: it loads more
while three cards are left and not at zero, it skips the cards it holds, and changing the kind starts a new deck and
drops late answers.

## Decisions

All settled. None is open.

- **`useDeck` learns three things:** a low-water mark (0 by default), the held ids passed to `deal`, and a `reset()`
  that ignores answers from before it.
- **The record lookup becomes one hook, `useRecords`,** used by both.
- **Nothing changes on screen or on the keys.** Where the two copies differ in behaviour, the Rate page's behaviour
  stays on the Rate page.

## Files you OWN

- `web/src/useDeck.ts`, `web/src/RatePage.tsx`, `web/src/SuggestionDeck.tsx`, a new `web/src/useRecords.ts` and their
  tests

## Files you must NOT touch

- The server, the card's look

## What to do

1. List the differences between the two copies in the outcome note.
2. Write tests for the Rate page's own behaviour against today's code: the low-water mark, no card twice, and a kind
   change during a load.
3. Move the page onto the hook.

## Acceptance

- Those tests pass before and after the move, unchanged.
- `RatePage.tsx` has no queue, undo or key handling of its own.
- `npm run check` exits 0. Deploy step: web only, the owner's.
