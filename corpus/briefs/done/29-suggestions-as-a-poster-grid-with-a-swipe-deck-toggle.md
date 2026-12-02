# Brief 29: Suggestions as a poster grid, with a switch to a swipe deck

**Depends on:** 25 (coloured ratings), 26 (the `thumb` size), 27 (the quiet actions), 28 (the routes and header).

**Builder:** Opus (a new grid, a deck sharing the Rate page's gesture code, one shared card).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task Suggestions shows a grid of poster tiles by default, and a toggle in its header switches the same list into
a swipe deck like the Rate page's; the choice is remembered on the device.

## Context

On 2026-12-02 the owner said: "Also the list style one after each other is not appealing, maybe we can do it a grid or
even a tinder swipe style." The controller asked and the owner answered the same day: a poster grid by default with a
toggle that switches the page into a swipe deck; the Rate page stays as it is.

Today Suggestions draws one `TitleRow` per suggestion in a single column (max width 880 px, from
[SuggestionsPage.tsx](../../../web/src/SuggestionsPage.tsx)), each with its "Because you liked X" note. The Rate page
([RatePage.tsx](../../../web/src/RatePage.tsx)) already has a deck: `SwipeCard` ([SwipeCard.tsx](../../../web/src/SwipeCard.tsx))
with right = Want to watch, left = Not interested, up = Skip, an Undo, keys 1-4 for the rating and arrows for the
swipes, and a `CardFace` (poster, title, facts, genres, score, plot). `SuggestionsResponse` rows are
`{ title, poster, because, ... }` (`shared/src/pool.ts`).

## Decisions

All settled. None of them is open.

- **Grid is the default; the toggle is a pair of icon buttons** (a grid icon and a cards icon, `aria-pressed`, each with a
  visible tooltip name "Grid" and "Deck") at the right of the header line, level with the heading. Reason: it is the
  familiar view switch of a file or photo list, and not a labelled tab strip. The choice is stored in
  `localStorage` under `lantern.suggestions.view` (wrapped in try/catch, grid when unreadable). It applies to All,
  Films and Series alike.
- **Grid tile** (an island like today's cards: `bg-surface`, hairline border, shadow): the poster at 2:3 (`size="thumb"`, linked
  to the title page), then the title in two lines at most, "year · Film" or "year · Series" in muted text, and one
  muted line "Because you liked <title>" (one line, ellipsised, a link). Columns: 2 on a phone, 3 from 600 px, 4 from 900 px, 5 from
  1200 px, in a container up to 1120 px wide (the page widens from today's 880 px for this view only). Gap 12 px, 16 on wide.
- **Actions on the tile, rating first, small:** under the text a four-step strip of icon-only buttons (the meter icon
  in the step's colour, each 40 px wide, labelled by `aria-label` and a `title` "Awful", "Meh", "Good", "Amazing") using the
  coloured style from brief 25 at tile size; and two 32 px icon buttons laid over the poster's top corners
  (bookmark = Want to watch on the right, block = Not interested on the left) on a `bg-page/80` backdrop with a 44 px
  hit area. Choosing anything saves the state and the tile leaves the grid (the existing `gone` behaviour and failure
  line). Controller's call (owner may overrule): the corner icons are icon-only, because a tile is too narrow for two labels.
- **Deck** (reuses `SwipeCard`): one card at a time on top of the next one's edge, as on the Rate page, with the same
  gestures (right = Want to watch, left = Not interested, up = skip to the next suggestion for this visit, not saved), the same
  keys (1-4 rate, arrows swipe, Z undo, with the same "page owns the key" guard) and the same Undo button, then the rating bar
  and the two quiet actions of brief 27 under the card. The card shows the poster (`normal`), title, facts, genres, score, the
  "Because you liked X" line and the plot from the OMDb record, which the deck asks for the card on screen and the next one
  only, as the Rate page does. When the 30 suggestions are used up the deck asks the server again (the `gone` set
  already filters what is rated) and shows "Nothing left to suggest from what you rated. Rate a few more." when
  there is nothing.
- **Sharing code without changing the Rate page:** move `CardFace` and `Key` out of `RatePage.tsx` into
  `CardFace.tsx` (the Rate page imports them; its output is byte-for-byte the same markup), give `CardFace` an optional `note` slot for
  the "Because" line, and put the deck's act/undo/keys in a `useDeck` hook in `web/src/useDeck.ts` used by the new
  `SuggestionDeck.tsx`. Do not move the Rate page onto `useDeck`: the Rate page "stays as it is".
  After the move, the Rate page's before and after shots must be identical and its tests unchanged.
- **Empty, loading and error states** keep their text and boxes from the page today; the loading skeleton is a grid of
  poster-shaped blocks in grid view.
- **Performance:** posters are `loading="lazy"` with the 200 px size; with brief 26 a rated title is local. No OMDb calls from the
  grid (the record is asked only by the deck, for two cards at a time).
- **Update the design record:** `docs/design.md` (Suggestions grid and deck), `corpus/wiki/web-app.md`,
  `corpus/wiki/decisions-later.md` (an entry: Suggestions is a grid with a deck toggle, 2026-12-02, owner's ask; the
  approved comps drew a column of cards), and `corpus/wiki/ai-tells.md` if a row points at the old list.

## Files you OWN

- [SuggestionsPage.tsx](../../../web/src/SuggestionsPage.tsx), new `SuggestionGrid.tsx`, `SuggestionDeck.tsx`, `ViewToggle.tsx`, `useDeck.ts`, `CardFace.tsx`
  and their tests, [RatePage.tsx](../../../web/src/RatePage.tsx) (imports of `CardFace` and `Key` only), [Icons.tsx](../../../web/src/Icons.tsx) (two icons)
- `docs/design.md`, `corpus/wiki/web-app.md`, `corpus/wiki/decisions-later.md`, the outcome, `log.md`

## Files you must NOT touch

- The Rate page's behaviour and markup, `SwipeCard.tsx` (reuse it as it is; if it needs a prop, add it without changing the default), the server.

## Steps

1. Before shots: Suggestions list, the Rate page (for the identical check), 1280x800 light and 390x844 dark.
2. Extract `CardFace` and `Key`; confirm the Rate page shots are identical.
3. Build the grid view and the toggle with its stored choice; test the toggle's storage fallback and the tile's actions
   (rating removes the tile, a failed save keeps it and shows the line).
4. Build the deck over `SwipeCard` and `useDeck`; test act, undo and the keys with the existing test helpers.
5. After shots: the grid (All, 8 tiles) and the deck, at the two sizes, light and dark; one of Films.

## Acceptance

- [ ] `/` opens a grid by default; the toggle switches to the deck and the choice survives a reload.
- [ ] A tile's rating strip and corner buttons save and remove the tile; a failed save keeps it with the error line.
- [ ] The deck's swipes, keys, Undo and rating bar behave as the Rate page's, except that up only advances.
- [ ] The Rate page is unchanged: shots identical, its tests unchanged and green.
- [ ] No horizontal scroll at 390 px; tiles keep 2:3 posters with no layout shift.
- [ ] Before and after shots are in `corpus/verify/2026-12-02-suggestions-grid/`.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the grid and the deck shots, then try the deck on the Android phone.
- `node cli.ts lantern deploy` from the vps-deploy checkout (web only; briefs 25, 27, 28 and 29 ship together, and 26 needs `all`).

## Owner decisions

- Asked 2026-12-02 (owner): a grid or a swipe style for Suggestions; then answered: grid by default with a toggle to a
  swipe deck, Rate page unchanged. The icon-button toggle, the tile layout, the corner icons and the 5-column width are the
  controller's calls (owner may overrule).

## Outcome (2026-12-02)

Built. `/` opens a grid of poster tiles (`SuggestionGrid.tsx`): 2 columns on a phone, 3 from 600 px, 4 from 900 px and
5 from 1200 px, in a page up to 1120 px. A tile has the `thumb` poster linked to the title, the name in two lines at most,
the year and kind, one ellipsised "Because you liked X" line, a four-step icon strip and two 32 px corner buttons with a
44 px hit area. A saved choice takes the tile out; a failed one keeps it with "That didn’t save. Try again." The switch
(`ViewToggle.tsx`) is kept under `lantern.suggestions.view`, with the grid as the fallback when storage throws or holds
anything else. The deck (`SuggestionDeck.tsx`) is `SwipeCard` over `CardFace` with the "Because" note. `useDeck.ts`
holds its queue, act, undo, rollback and keys. Up skips for the visit and saves nothing. When the queue runs out the
deck asks the server once more, minus what was rated or skipped, then shows the "Nothing left" line. `CardFace` and
`Key` moved to `CardFace.tsx`. The Rate page's 1280 light and 390 dark PNGs are byte-identical before and after (`cmp`),
and `rate.spec.ts` passes unchanged.

Deviations:

- The switch is a `RadioGroup` of two icon radios, not `aria-pressed` buttons: the base-ui skill's rule 16 makes a view
  mode kept on the device a radio group. `components/ui/RadioGroup.tsx`, outside the owned files, gained an optional
  option `name` (the `aria-label` and `title` of an icon-only radio). It adds nothing to the existing callers' markup.
- A tile's strip and corner buttons are one guarded `ToggleGroup`, the picker that saves (rule 16): one Tab stop a tile.
- The header stays 1120 px in both views so the switch doesn't move under the pointer; the deck body is a 760 px
  column like the Rate page's. Undo sits at the right of the kinds line, since the heading line holds the switch.
- A tile shows the start year only, with the design's hairline separator in place of "·".
- The strip's cells share the tile's width, so they come to about 39 px at 390 px against the brief's 40 (computed,
  not measured).
- The deck has no Skip button and no swipe hint: under the card come brief 27's caption with its two icon buttons, then
  the rating bar, as the brief lists. Up and ArrowUp skip.
- Test files beyond the owned ones: `web/e2e/data.ts` (eight suggestions, plots for two), `web/e2e/shots.spec.ts` (deck
  and Films shots) and a new `web/e2e/suggestions.spec.ts`, with copies of the Rate spec's helpers and a touch swipe
  through CDP.

Checks: `npm run check` exits 0 (a first run failed on two unrelated test timeouts at load average 31). Vitest:
`ViewToggle`, `SuggestionGrid` and `SuggestionDeck` tests, 15 cases. Playwright against a seeded scratch API:
`suggestions.spec.ts` 5/5, `rate.spec.ts` 4/4, and the suggestions tests of `screens.spec.ts` (focus ring, reduced
motion, no sideways scroll) and `states.spec.ts`. Shots are in `corpus/verify/2026-12-02-suggestions-grid/`.
Question for the owner: on a phone the reason line truncates to "Because you liked Qu…"; keep one line or allow two.
Ready for deploy: `node cli.ts lantern deploy`.
