# Brief 28: Suggestions opens on All, with Films and Series as their own pages, and no narrative line

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task the Suggestions page has no explanatory paragraph and no All/Films/Series tabs; the first screen is all
suggestions, and films only and series only are pages of their own, reached from a quiet line of links.

## Context

On 2026-12-02 the owner said: "Remove the narrative under Suggestions and the tabs looks pretty bad on that page, maybe
we can refactor that functionality out somehow. We might want on sugestions to show only all or do the filters more
subtles. Also we can create different pages for each so that the user defaults enter all and goes to specific only when
he wants to."

Today [SuggestionsPage.tsx](../../../web/src/SuggestionsPage.tsx) keeps the kind in state (`useState<TitleKind | undefined>`),
renders the heading, the paragraph "From the genres, directors and writers of what you rated, liked and disliked. Built
on N ratings." and `KindFilter` ([KindFilter.tsx](../../../web/src/KindFilter.tsx), a segmented radio group All / Films /
Series), and asks `/v1/suggestions?kind=`. Routes ([route.ts](../../../web/src/route.ts)) have one `suggestions` page at the
base path. `KindFilter` is also used by the Rate page and the lists; those stay as they are.

The unslop research ([ai-tells.md](../../wiki/ai-tells.md) line 86) marks the paragraph a Keep because it was drawn word for
word on the approved comps. The owner's ask of 2026-12-02 overrides that drawing.

## Decisions

All settled. None of them is open.

- **The paragraph goes entirely**, including "Built on N ratings." The empty and error states under it stay as they
  are ("Rate a few titles you liked...", "Nothing left to suggest...").
- **Routes:** `/` stays All (the base path). New: `/films` and `/series`. In `Route` the suggestions page gets an
  optional `kind` (`"movie" | "series"`); `routeOf` and `hrefOf` map `films` to `movie` and `series` to `series`.
  `SECTIONS` in [Shell.tsx](../../../web/src/Shell.tsx) keeps one "Suggestions" entry that is current on all three.
  Document titles: "Suggestions", "Film suggestions", "Series suggestions" (each with "· Lantern").
- **The quiet control:** one line under the heading, `text-small` in muted ink: on All, "All titles · Only films · Only
  series" where the current one is plain bold ink (`aria-current="page"`) and the others are ordinary links; on a kind
  page the same line with that kind current. Reason: it is the familiar "showing X, switch to Y" line of a mail or
  file list, real links (open in a new tab, Back works), with none of the weight of a segmented control. No pills, no
  fill, no underline until hover.
- **State across pages:** none beyond the URL. Rated or dismissed titles are removed from the list as today; moving
  to another kind page reloads that kind. The `gone` set resets on a route change (a new page).
- **`KindFilter` is not deleted.** The Rate page and the Watchlist and Ratings pages still use it.
- **The deck and the grid** are brief 29; this brief only changes the header and the routes, and the list keeps drawing
  `TitleRow` until then.
- **Update the design record:** `docs/design.md` (Suggestions), `corpus/wiki/web-app.md` (routes), the `ai-tells.md`
  row for the paragraph (now removed, by the owner's ask) and `corpus/todos/unslop-the-ui.md` (no row for it, so add
  a line "the Suggestions paragraph: promoted to brief 28").

## Files you OWN

- [route.ts](../../../web/src/route.ts), [route.test.ts](../../../web/src/route.test.ts), [App.tsx](../../../web/src/App.tsx) (the switch),
  [SuggestionsPage.tsx](../../../web/src/SuggestionsPage.tsx), [Shell.tsx](../../../web/src/Shell.tsx) (current-page match only), a new
  `SuggestionKinds.tsx` for the link line and its test
- `docs/design.md`, `corpus/wiki/web-app.md`, `corpus/wiki/ai-tells.md` (one row), `corpus/todos/unslop-the-ui.md` (one line), the outcome, `log.md`

## Files you must NOT touch

- `KindFilter.tsx`, `RatePage.tsx`, `ListPage.tsx`, the server (the `kind` query already exists).

## Steps

1. Before shots: Suggestions at 1280x800 light and 390x844 dark.
2. Add the routes with tests (`/`, `/films`, `/series`, `hrefOf` round trip, a trailing slash, the dev base).
3. Rebuild the page header and the link line; drop the paragraph.
4. After shots of All and Films, same sizes. Check the keyboard order and `aria-current`.

## Acceptance

- [ ] `/` shows all suggestions with no paragraph and no segmented control; `/films` and `/series` show only that kind.
- [ ] The link line marks the current page and each other entry is a link that changes the URL.
- [ ] The nav's Suggestions item is current on all three pages.
- [ ] Route tests pass; before and after shots are in `corpus/verify/2026-12-02-suggestions-routes/`.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts lantern deploy` from the vps-deploy checkout (web only). The server serves the page for any path of the SPA
  already (the stack uses SPA fallback); check `/lantern/films` loads after the deploy.

## Owner decisions

- Asked 2026-12-02 (owner): remove the narrative, take the tabs off, separate pages with All as the default. The
  `/films` and `/series` paths and the "All titles · Only films · Only series" line are the controller's calls (owner may overrule).

## Outcome (2026-12-02)

Built as specified. `Route` suggestions has an optional `kind`; `/films` and `/series` map to it and `hrefOf` round-trips.
`SuggestionKinds.tsx` is the one muted line ("All titles · Only films · Only series", current in bold ink with
`aria-current="page"`, the rest real links); the paragraph and `KindFilter` are gone from the page (`KindFilter.tsx` stays
for the other pages). The nav needed no change: `current` is the page name, which is `suggestions` on all three. The page
is keyed on its kind in `App.tsx`, so the `gone` set resets on a route change (an effect that reset it tripped the
`set-state-in-effect` lint). Titles: "Suggestions", "Film suggestions", "Series suggestions". Shots in
`verify/2026-12-02-suggestions-routes/` (before: All only; after: All and Films, 1280 light and 390 dark), taken against a
seeded scratch API; keyboard order is the link line after the heading, links natively focusable. `npm run check` exits 0.
