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

## Outcome (2026-12-22)

Built as written, in the commit ending in "(brief 39)". `RatePage.tsx` has no queue, undo or key handling left, and
nothing changes on screen. `RatePage.test.tsx` is new: its seven tests ran against the old page first and passed
unchanged after the move, and each fails when the line it guards is broken.

What differed between the two copies, and where it is now:

| | The Rate page | `useDeck` before | Now |
|---|---|---|---|
| When it asks for more | two cards left | none left | `lowWater`: 2 for Rate, 0 for Suggestions |
| The cards it holds | named in the request, and filtered from the answer | filtered only | `deal` gets their ids; Suggestions ignores them |
| Another kind | empties the queue, asks again, drops late answers, keeps the Undo list | none: Suggestions mounts a new deck | `reset()` |
| A skip | saved, and taken back on Undo | whatever the page passes | the page's own `save` and `revert` |
| Telling the page what left | no | `leave` and `back` | unchanged, Rate passes neither |
| A card that comes with its record | shown at once, not looked up | not possible | `useRecords` handles both |

- The Context says the page asks "while three cards are left". It asked below three, so with two left, and still does.
- One fault went away with the copy: an answer from before a kind change also cleared the new deck's "asking" flag,
  so the page could ask twice. No one could see it.

**Owner step:** `node cli.ts lantern deploy` from the vps-deploy checkout (web only).
