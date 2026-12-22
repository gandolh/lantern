# Brief 42: Undo takes back the card it names

**Depends on:** brief 39. It moves the Rate page onto `web/src/useDeck.ts`, so this is then one repair in place of
two.

**Builder:** Opus: the order of requests that are still on their way.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Undo on a deck takes back the last card, also when the network is slow or fails.

Today it goes wrong in three ways. The code is in `web/src/useDeck.ts:105-116` and, until brief 39 is built, also in
`web/src/RatePage.tsx:127-136`.

1. A failed Undo has already dropped its card from the list of things to undo. The page says "Couldn't undo "Silver
   Echo". Try again." A second press then takes back the card before it, so a rating the person wanted to keep is
   deleted, and the one they wanted gone stays.
2. Undo doesn't wait for the save it takes back. When the save is slower than the Undo, it lands last. The card is
   back on screen, and the rating is still on the server. This happened in 5 of 5 runs with a save held up for 0.7
   seconds.
3. The Rate page asks for more cards while saves are still on their way, and doesn't name those cards in `exclude`
   (`web/src/RatePage.tsx:54-57`). With saves that take 1.5 seconds and quick answers, cards already rated were dealt
   again.

## Decisions

All settled. None is open.

- **After a failed Undo, the next press tries the same card again.** The entry goes back on top of the list. The card
  stays on screen, as today.
- **If the person gives that card a new verdict in place of a second Undo,** the old entry is dropped, so a card is
  never in the list twice.
- **Undo is sent after the save of the same card has ended.** The card comes back on screen at once, as today. If the
  save failed, there is nothing to send.
- **Cards whose save is still on its way are named in `exclude`** with the cards the deck holds.
- **The words on screen stay.**

## Files you OWN

- `web/src/useDeck.ts`, `web/src/RatePage.tsx`, `web/src/SuggestionDeck.tsx` and their tests

## Files you must NOT touch

- The server, `web/src/titlesApi.ts`

## What to do

1. Write three tests against today's code and see them fail: rate two cards, let the first Undo fail and press it
   again; press Undo while the save is held; rate quickly through a refill while saves are held.
2. Keep the promise of each save beside its entry, and repair the three cases in the hook.

## Acceptance

- In the first test the second press deletes the rating of the second card, and the first card's rating is never
  touched.
- In the second test the delete is sent after the save has answered.
- In the third test no card shows twice.
- `npm run check` exits 0. Deploy step: web only, the owner's.
