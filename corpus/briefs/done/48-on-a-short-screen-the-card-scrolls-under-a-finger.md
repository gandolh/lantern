# Brief 48: On a short screen the card scrolls under a finger

**Depends on:** none. Brief 51 also touches `corpus/wiki/decisions.md`: build one after the other.

**Builder:** Sonnet: one class, one line of text and a browser test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

On a phone with a short screen, the end of the card can be read without skipping the title by accident.

The buttons under the card stick to the bottom of the screen and cover what is behind them. With a full plot on a 360
by 640 screen they hide 112 px of the card on Rate and 74 px on the Suggestions deck, which is three to four lines. At
390 by 664 it is 42 and 50 px. The natural move is to drag the card up. The card takes every touch (`touch-none`,
`web/src/SwipeCard.tsx:75`), so the page doesn't move, and a drag of more than 90 px counts as a skip. On Rate a skip
is saved for good. With text at 130% the buttons hide 323 px of it at 360 by 640.

On a 390 by 844 screen the card fits and nothing is wrong.

## Decisions

All settled. None is open.

- **On a screen up to 45em high, an upward drag scrolls the page,** through `touch-action: pan-y` in a height query. This is the owner's answer, 2026-12-23.
  In `em` the limit grows with the reader's text size, so it also covers a tall phone with large text.
- **There, Skip is the button and the up key.** Right and left swipes stay everywhere. This changes one line of the
  decision "Swipes on the cards are for the titles not seen" of 2026-11-04, so the decision gets a dated note.
- **On a taller screen nothing changes:** up is still skip.
- **The line under the card leaves out "up to skip" where it isn't so.**

## Files you OWN

- `web/src/SwipeCard.tsx`, the line of text in `web/src/RatePage.tsx`, `web/e2e/rate.spec.ts`,
  `corpus/wiki/decisions.md`

## Files you must NOT touch

- `web/src/CardFace.tsx`, the buttons, `web/src/useDeck.ts`

## What to do

1. Write a browser test with real touch events at 360 by 640: an upward drag of 160 px, then a drag to the right.
   `web/e2e/suggestions.spec.ts:30-45` has the helper.
2. Add the class and hide the words with the same height query.

## Acceptance

- At 360 by 640 the upward drag scrolls the page and saves nothing, and the drag to the right saves "want to watch".
- At 390 by 844 an upward drag skips, as today.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-23)

Built in the commit ending in (brief 48). The class and the hidden words were not quite enough: a finger that set off
sideways and then went up still skipped, since the browser only scrolls a drag that begins upward. The card now asks
its own `touch-action` and has no "up" where it is `pan-y`, for the mouse too.

Browser tests with real touch events at 360 by 640, on a long plot: a drag up from the picture and from the plain text
scrolls and saves nothing, then a drag to the right saves "want to watch"; a drag that begins up and turns right saves
nothing, at the top and at the end of the page. At 390 by 844 a drag up skips. A drag that starts on the title does
nothing sideways, as before, because it is a link.

**Owner steps:** `node cli.ts lantern deploy` from the vps-deploy checkout.
