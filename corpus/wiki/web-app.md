---
summary: What the Lantern page is made of as of 2026-11-13 - the Base UI wrappers under web/src/components/ui/ (RadioGroup, ToggleGroup, Tabs, Button), which widget uses which, the rating page's key guard, where Base UI stops, and the look (the Lamplight redesign of 2026-11-13) - Tailwind 4 in one stylesheet, the family's token names with Lantern's values, the six-size type scale in two faces, light-dark() colour tokens and the Light / Dark / System switch on data-theme - and the Playwright and contrast checks.
updated: 2026-12-23
---

# The web app: controls and look

The page is React on Vite in `web/src`. Base UI 1.9.0 (`@base-ui/react`, pinned) is used only through
three wrappers in `web/src/components/ui/`, imported by subpath; the rest of the page never imports it.
The code wins where this page and it disagree. Why: [decisions.md](decisions.md), "Base UI for the
filter, the picker and the tabs, hand-built where it has no part".

## Routes

Suggestions are three pages: `/` (all kinds), `/films` and `/series`, one `suggestions` route with an optional `kind`. They share the nav's Suggestions item. A quiet line of links, `SuggestionKinds.tsx`, switches between them; no segmented control.

Each shows the list as a grid of poster tiles (`SuggestionGrid.tsx`) or as a swipe deck (`SuggestionDeck.tsx`),
switched by `ViewToggle.tsx` and kept on the device under `lantern.suggestions.view` (grid when unset or
unreadable). `SuggestionsPage.tsx` holds the query and two sets for the visit: `gone` (saved from either view;
the grid drops it, either view's Undo puts it back) and `skipped` (the deck's up, never saved). When its cards or its
tiles run out, either view asks for the next thirty and names the titles to leave out in `exclude`: the deck its held
cards, then the skips, then `gone`; the grid only `gone`. There is room for 200, the newest first, so after more than
200 skips the oldest come round again. "Nothing left to suggest" shows only when the server answers with an empty list and no tile is left on the page.

The grid has the undo line of the lists (`UndoLine.tsx`) for its last verdict, and none after a switch of view. Undo
saves "no verdict", since the server suggests only titles without one. The tile comes back to its place, or comes first
when the page asked for new titles meanwhile. A second press while it is on its way does nothing, and a newer verdict
takes the line over: the older Undo still brings its tile back, or leaves it away when it failed.

`/rate` and the Suggestions deck share `useDeck.ts` (the queue, asking for more, act, undo, the failure rollback and
the window keys), `useRecords.ts` (OMDb's details for the card on screen and the next, once each) and the card itself,
`CardFace.tsx`, which Suggestions gives a `note` slot for "Because you liked". What only `/rate` does: it asks for more
while two cards are left, saves a skip, and starts a new deck when the kind changes (answers
from before the change are dropped, and Undo keeps its list).

The requests of one card go out one at a time. Undo shows the card at once and sends its delete after the save has
answered, or nothing if that save failed. An Undo that fails goes back on top of the list, so the next press tries the
same card, unless the card has a new verdict by then. A deal names the cards the deck holds and those whose save is
still on its way.

The server still has a rating whose Undo failed, so the deck keeps it in `notUndone` and sends the delete again before
the card's next action, a skip included. If that fails too, the action isn't saved: the card comes back with "Couldn’t
undo", and the next action tries once more. `SuggestionsPage` holds the map, so a look at the grid doesn't lose it.

## Going back to a list

`route.ts` keeps the place of a page in its history entry (`history.state`), and `useEntry.ts` reads and writes one value
of it: the tab, the kind and the number of pages from "Show more". `route.ts` adds the scroll position `y` itself, when
the scrolling rests and before a link is followed. An entry holds only such small values, never titles or ratings.

- **Back, Forward and a reload** read the list again, with as many pages, and `useScrollBack(drawn)` scrolls once the rows
  are drawn. The browser's own attempt is off (`scrollRestoration`). A page without that hook is scrolled on the next frame.
- **A new entry starts empty**, so a tap on a tab of the navigation opens All at the top. Replacing the address of the same
  page (typing in Search) keeps what the entry remembers.
- **An entry from an older version**, or with a value the page doesn't know, opens as a fresh page: All, the first rows,
  the top. Each value has its own reader that falls back.
- **A list that has become shorter** shows all it has. If the place is past its end, the page stops at the bottom.
- **Suggestions** asks for a new list on the way back, without the `exclude` of the visit before. A title with a verdict stays
  away, since the server knows it. A title skipped in the deck comes round again, as on any new visit, because a skip is
  saved nowhere and an entry holds no titles. After a new rating the server may also rank the titles in another order.

## The numbers on the Ratings tabs

They come with the list's own answer: `TitleList` reports them to the page through `onCounts`, with each answer and after
each saved change. They are the answer's counts, moved by the changes saved since, so Undo moves them back. The page holds
them, so they stay while another tab loads or fails to.

- **A change that failed to save** moves nothing, and neither does an Undo that failed.
- **The Undo line goes away with its tab.** A change or an Undo that is still on its way when the list is read again (another
  tab or kind) may or may not be in the new answer, so once it is saved the list is read once more. The tabs then show
  what the server has.

## Which widget is made of what

| Widget | Where | Wrapper | Keys |
|---|---|---|---|
| Kind filter (All, Films, Series) | search, watchlist and ratings lists, `/rate`, through `KindFilter.tsx` | `RadioGroup`, `look="segmented"` | one Tab stop; arrows move and choose |
| State picker (four ratings, want to watch, not interested) | title page, every list row (`compact`) | guarded `ToggleGroup` | one Tab stop; arrows move focus only; Space, Enter or a tap saves; tapping the pressed one clears |
| Ratings tabs (All, four ratings, not interested) | the ratings page | `Tabs`, with `activateOnFocus` | one Tab stop; arrows move and choose |
| Theme (Light, Dark, System) | the account page, through `ThemeSwitch.tsx` | `RadioGroup`, `look="list"` | one Tab stop; arrows move and choose; kept on the device, nothing goes to the server |
| View (Grid, Deck) | Suggestions, through `ViewToggle.tsx` | `RadioGroup`, `look="segmented"`, options with a `name` (icon only: `aria-label` and `title`) | one Tab stop; arrows move and choose; kept on the device |
| Tile picker (four rating icons, the two corner buttons) | each Suggestions tile | guarded `ToggleGroup` | one Tab stop a tile; arrows move focus only; a saved choice takes the tile out |

- **A filter chooses on arrows** because nothing is saved: trying each option is the point. **The picker
  does not**, because a choice is a write to the server, so an arrow press must not save.
- **The picker's two rows** (the four ratings, then want to watch and not interested) are plain wrappers inside the one group;
  Base UI registers items by context, so the group still has one Tab stop. A list of 50 rows has 50
  picker stops, not 300.
- **`ToggleGroup`** takes `value` as one string or null and tells `onValueChange` the new choice or
  null (cleared). The optimistic change and its rollback ("That didn't save") live in `StatePicker`.
- **`KindFilter`** holds the one list of kinds. It turns "no kind" into the value `all` and back.
- **Tabs have no panel.** The strip is passed into `TitleList` as its `tabs` prop and the list below it
  is the panel; a `Tabs.Panel` would need `TitleList` to take the strip and the content as children.
  `Tabs` wraps the whole `TitleList` instead.

## The rating page's keys

`/rate` listens on the window: `1`-`4` rate, arrows swipe, `Z` undoes. `web/src/keys.ts`
(`pageOwnsKey`) skips an event whose target is in a text field, a `tablist` or a `radiogroup`, so
arrowing through the kind filter chooses and never swipes. A plain `role=group` is deliberately not
skipped: the rating buttons sit in one, and arrows must keep swiping after one is tapped. The Suggestions deck
listens the same way, through the same `useDeck.ts`, and only while the deck is shown; the view switch is a
`radiogroup`, so arrowing through it never swipes.

## Where Base UI stops

- `SwipeCard.tsx`: a pointer-drag card with no Base UI part.
- The rating actions on `/rate` and in the Suggestions deck: buttons that act, not toggles.
- The undo notice on the lists and the Suggestions grid (`UndoLine.tsx`): a sticky `role=status` line that stays until the next change. A Base UI
  toast would time out. The list keeps the verdict saved last for each row, and Undo restores that one.
- Text inputs (search, sign in): native.
- Buttons that only act are `Button`, a thin wrapper on Base UI's Button with a `default`, a `primary` and a `link` look.
- `Shell.tsx`'s section links: navigation with `aria-current`.
- There is no dialog, menu, popover, select or checkbox in the page.

## The look

One stylesheet, `web/src/styles/index.css`: `@import "tailwindcss"`, an `@theme` that clears Tailwind's own
colour, type, radius, shadow, container, breakpoint, blur and easing scales (so a stray `bg-red-500` or
`text-sm` produces nothing), and a small `@layer base`. The layer order is `theme, base, vendor,
components, utilities`; nothing third-party is imported.

- **Tokens.** The family's names (`page`, `surface`, `surface-sunk`, `ink`, `ink-muted`, `line`, `accent`,
  `danger`, `ok`, `shadow-card`, the radii `control`, `card` and `pill`) with Lantern's values, and
  Lantern's own: `accent-text` and `accent-hover`, `control`, `control-hover` and `control-raised` (a rating
  bar at rest, a quiet action, the chosen filter tile), `outline` (edges that must be seen), `focus`, the
  four steps `awful` (red), `meh` (orange), `good` (lime) and `amazing` (green) with `on-awful` to `on-amazing`, `poster-bg`,
  `poster-shadow`, `poster-1-bg` to `poster-6-ink` (the type-set poster tints), `shadow-float`,
  `shadow-poster`, `font-display`, `bar`, `height-top`, `height-tab`, `container-page`, `z-bar` and
  `z-notice`. A name says a role, never a value. The `bar` colour stays a `srgb` `color-mix`, because
  Tailwind's `/88` suffix compiles to `oklab` and shifts the colour. The tokens' names are repeated in
  `web/src/lib/cn.ts`, or tailwind-merge drops a class it reads as a clash. `web/src/styles/contrast.test.ts`
  measures the pairs in both themes.
- **Type scale.** Six sizes, 12, 14, 16, 20, 28 and 40 px, named `note`, `small` and `meta` (14), `body` and
  `input` (16), `heading` and `card-title` (20), `score` and `page-title` (28), `display` (40, a title
  page's name from 760 px) and `code`. Each carries its line height, and the weight and tracking where it has
  one (`--text-*--line-height`). Body is 16 on a 24 line, on `body`; `html` keeps the reader's size. Hanken
  Grotesk (`font-sans`) sets the text and Bricolage Grotesque (`font-display`, with its optical size axis)
  the titles and figures; both load from `@fontsource-variable` in `main.tsx`.
- **Themes.** Each colour token is `light-dark(light, dark)`. `color-scheme` on `<html>` picks one:
  `light` by default, `dark` for `data-theme="dark"`, `light dark` for `system`, which then follows the
  operating system with no script. Dark has no shadows: a card is a lighter surface with a `line` ring. The choice lives in `localStorage` under `lantern.theme` (one origin serves every app, so a bare `theme` key would be shared); the old bare `theme` is read once, when `lantern.theme` is empty, to carry the choice over, and never written or deleted. The store and the boot
  script come from the vendored theme library (`web/vendor/theme/`, theme 1.0.0, never edited), both given
  `THEME_OPTIONS` from `web/src/theme-options.ts`, the one place the two `theme-color` colours are written. The
  library's `themeBoot` plugin in `web/vite.config.ts` puts the boot script in `<head>`, after the meta, where it sets
  the attribute and the meta before the first paint; `web/src/theme.ts` (`createThemeStore`) takes over and moves the
  meta when System follows a change. `dark:` is keyed off the same attribute
  but no class name uses it.
- **Preflight.** Tailwind's reset removed what the page leaned on: `@layer base` puts back a paragraph's 1em
  margin and a link's accent colour and underline. Every heading, list and definition list carries its own
  classes.
- **State from Base UI's attributes**, not from `aria-*` selectors: `data-checked` (segmented filter, radio
  dots), `data-pressed` (the picker's buttons, one fill and one text colour per rating), `data-active` (a tab).
- **Dynamic names are lookups.** The swipe card's labels, the picker's pressed colours and the card's
  dragging, leaving and reduced-motion looks are tables of whole utility strings; its transform is the one
  inline `style`, computed from the pointer.

## Tests

Browser specs (`web/e2e/`, Playwright 1.63.0, headless Chromium, `npx playwright test` from `web/` against a
running page with a seeded local account): a focus ring on every Tab stop of each screen, no running animation
or transition under reduced motion (the swipe card included: it leaves with no transition), no sideways scroll at 390 px, the theme switch,
the swipe card, the number keys, the arrows and Z on `/rate`, and on Suggestions the grid's tiles, the stored
view, the deck's keys, a mouse drag and a touch swipe (`suggestions.spec.ts`, the touch through CDP). They stub the data routes with stand-in titles,
so they need no title pool and make no outside call; `back.spec.ts` opens a title from each list and goes back, at 390 and
1280 px; `shots.spec.ts` writes screenshots when `SHOTS_DIR` is set.

jsdom (per file, `// @vitest-environment jsdom`) for the guarded wrapper, the picker, the key guard, the view
switch's storage fallback, the grid's tile saves, the deck's act, undo and keys, Suggestions past its first thirty titles, and `/rate` against a stand-in server (dealing, a kind change, skip, and Undo with slow and failing requests),
and the way back to a list (`useEntry.test.tsx`, the whole page over a stand-in server);
static markup for the kind filter's roles and `aria-checked`. Tabs and the radio group's keyboard
behaviour was checked in a browser run, not in a test. The stylesheet test (`web/src/styles/stylesheet.test.ts`)
imports `index.css?inline` through the Tailwind plugin in the root vitest config and checks that the
cleared scales emit nothing, the tokens do, `wide:` is 760px and the root has no font size; `cn.test.ts`
checks the merge lists; `theme.test.ts` and `ThemeSwitch.test.tsx` cover the switch and that the page
colour matches in the stylesheet, the theme-color meta and the store.
