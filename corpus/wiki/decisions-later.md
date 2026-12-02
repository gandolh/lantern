---
summary: Locked calls for Lantern made from 2026-11-11 on, split off decisions.md on 2026-12-02 when that page passed the corpus size limit. The house style harness, Base UI for the filter, picker and tabs, Tailwind on the family's token names, the server in the house code structure, the redesign "Lamplight" (2026-11-13) and the gray neutrals that replaced the warm paper (2026-11-29). The product calls stay on decisions.md.
updated: 2026-12-02
---

# Decisions, from 2026-11-11

The product calls (one user, films and series, four steps, OMDb and IMDb's files, swipes for the titles not seen) are on
[decisions.md](decisions.md). The same rules apply here: an entry needs an explicit revisit and a [log.md](../log.md) entry to change.

## The house style, formatted and checked
_2026-11-11_. Lantern adopts the estate's quality harness: Prettier at width 120 (one commit
reformatted 52 files, 199 old lines), the house ESLint config with six typed rules through
`projectService`, `verbatimModuleSyntax` and `erasableSyntaxOnly`, and `npm run check` as the gate.
The configs are a vendored copy of the skills library's `house-style` folder, refreshed by
`npm run house-style:sync`, because the image's `npm ci` runs without git and a git dependency would
need it. For the same reason `tsconfig.base.json` holds the house flags itself: the image copies
only that file before `tsc -b server`. Markdown stays out of Prettier. Rejected: width 150, which
fits Lantern's wide lines but splits the estate in two; a vitest alias in place of `pretest`, which
would test source the server never ships.

## Base UI for the filter, the picker and the tabs, hand-built where it has no part
_2026-11-11_. Lantern declared `@base-ui/react` and used none of it; three kinds of hand-built button
rows (the kind filter in four copies, the state picker, the ratings tabs) had no keyboard model beyond
Tab. They moved onto Base UI wrappers in `web/src/components/ui/`: the filter a `RadioGroup` (nothing
is saved, so arrows choose), the picker a `ToggleGroup` whose arrow keys only move focus (a choice is a
write), the ratings tabs `Tabs` with `activateOnFocus`. The swipe card, the rating actions, the undo
notice and the text inputs stay hand-built or native. Rejected: a `ToggleGroup` for the filter (the
estate's rule gives a filter arrows that choose), a Base UI toast for the undo notice (it would time out
on a list people scroll), and keeping the `/rate` filter as plain buttons to spare the key handler.
The key guard skips radio groups and tab strips but not a plain `role=group`, because the rating buttons
sit in one. See [web-app.md](web-app.md).

## Tailwind on the family's token names, Lantern's values
_2026-11-11_. The page's one plain stylesheet (933 lines, 92 classes) became Tailwind 4.3.5 utilities on
the estate's rule that whole apps move. The token names are the small-tools family's (`page`, `surface`,
`ink`, `ink-muted`, `line`, `accent`, `danger`, the radii `control`, `card` and `pill`), which Wicket and
the-board share; the values stay Lantern's warm palette, and Lantern-only tokens take the same namespaces.
Tailwind's own colour, type, radius, shadow, container and breakpoint scales are cleared, so only these
names exist. Colours are `light-dark()` pairs and `color-scheme` follows `data-theme` on `<html>`, so the
Light / Dark / System switch (light on a first visit, kept in `localStorage`) needs no `dark:` class and
System follows the operating system in CSS. Type is a named scale at the old 15 px root's pixels, with the
15 px on `body` (`html` keeps the reader's size). _Changed 2026-11-13 (see "The redesign, Lamplight"): six sizes,
body at 16, two faces. The palette, the family names and `light-dark()` stand._ Rejected: keeping Lantern's own names (`--bg`, `--text`)
until the redesign, which would split the family's naming; Tailwind's default scales alongside the tokens,
which lets an off-palette colour in unseen; and a `[data-theme="dark"]` block redefining every colour, which
the skill's `light-dark()` makes unnecessary. Revisits the earlier line "dark mode follows the system".

## The server in the house code structure
_2026-11-11_. The server moved from a layer split (`routes/`, `pool/`, `sources/`, `suggest/` and a flat
root) to the estate's code structure: `server.ts` listens and `app.ts` builds, `config.ts` is the one
reader of the environment, cross-cutting plugins in `plugins/` wrapped in `fastify-plugin`, one folder
per domain under `features/<name>/` used through its `index.ts`, and a zod schema on every route through
`@fastify/type-provider-zod`, so a field the schema doesn't name never leaves the server. The error body
stays Lantern's `{ code, message }`, which the page parses. Tests pass dependencies as plugin options
(`buildTestApp`), with no decorators as a test seam. Rejected: keeping the layer split, which scatters one
domain over four folders; `@fastify/autoload`, which hides the registration order that is the
architecture; TypeBox, because the contract is already zod in `shared/`. Two settings are Lantern's own:
`connectionTimeout` is 45 s, because it cuts a response still being computed and the record route waits
in the OMDb queue and on a slow call for about 26 s with no byte sent (a 20 s run completed at 45 s and
was cut at 10 s); `keepAliveTimeout` is 125 s, above Caddy's two-minute idle keep-alive. A route declares
only the statuses its own handler sends: a declared 401 would run the session guard's reply through the
serializer. The poster route sends image bytes, so it has no response schema.

## The redesign, Lamplight
_2026-11-13_. The owner approved the direction on the estate redesign board
([docs/design.md](../../docs/design.md)). Two earlier lines change:

- **Meh moves from ochre to a stone blue-grey.** Before: `#8a6a3a` / `#d6b98a`, beside amazing's amber, so
  the two blurred. Now `#50667c` / `#819bb7`; awful, good and amazing keep their hues, tuned for contrast,
  and the white `on-rating` gives way to `on-awful`, `on-meh`, `on-good` and `on-amazing`. Rejected: keeping
  ochre and separating them by shape alone.
- **Six sizes in two faces** (12 to 40, body 16; Hanken Grotesk and Bricolage Grotesque from
  `@fontsource-variable`) replace twelve sizes at 15 px and the system font. Rejected: Google Fonts links.

## Gray neutrals instead of the warm paper
_2026-11-29_, brief 23. The owner asked for gray backgrounds instead of beige. The page, surface, sunk fill
and hairline take the same cool grays as the estate's other gray apps (light `#eceef1` / `#ffffff` /
`#e2e5e9` / `#d5d9df`, dark `#111316` / `#1d2024` / `#0b0c0e` / `#34383e`). The tokens between those roles
(control, control-hover, control-raised, outline, the poster's shadow) became grays at the WCAG luminance
they had before, so no text or edge pairing lost contrast. This overrides the warm ground of the approved
Lamplight design; text, the amber, the state colours and the type stay. See [docs/design.md](../../docs/design.md).
_Rejected:_ snapping the control tokens to the nearest role, which would have merged control and
control-hover and dropped the hover state.

## The four rating steps run from red to green
_2026-12-02_, brief 25. The owner asked for rating buttons colour-coded from the red of awful to the green of amazing.
Awful stays red, meh moves from blue-grey to orange, good from green to lime and amazing from amber to green; a step
shows a tint at rest and its solid colour when chosen. This overrides the Lamplight meh decision above: meh left ochre
because it sat beside amazing's amber and the two blurred, and with amazing green that clash is gone. The accent
(amber) is no longer a rating colour. _Rejected:_ keeping meh blue-grey, which breaks the red-to-green order.

## The title card's other two actions are small and quiet
_2026-12-02_, brief 27. The owner said Want to watch and Not interested were too big and sat under the seen option. The
four-step rating is now the card's one primary control, under the muted caption "Seen it? Rate it."; the other two
states are ghost buttons (36 px high on wide, 40 px on a phone, 16 px icon, text labels kept) on one line beneath it,
and the chosen one is solid ink. The same arrangement is on the title page. This changes the action sizing of the
Lamplight card; the Rate page keeps its own button row. _Rejected:_ icon-only buttons, since an icon alone does not say
"Not interested".

_Follow-up 2026-12-02._ The owner chose "Icons beside the bar": Want to watch and Not interested are now two icon
buttons (bookmark and block, 36 px square, 40 px on a phone, `aria-label` and `title` carry the names, chosen is solid
ink) on the caption line, right-aligned, so the separate button line is gone. A phone row went from 264 to 224 px
(248 before brief 27). Hover shows the name through `title`; the app has no tooltip wrapper. This replaces the text
labels above; "icon-only buttons" are no longer rejected.

## Suggestions is a poster grid with a switch to a swipe deck
_2026-12-02_, brief 29. The owner found the one-after-another list unappealing and chose a grid of poster tiles by
default, with a switch in the header that turns the same list into a swipe deck like the Rate page's; the Rate page
stays as it is. The approved Lamplight comps drew a ranked column of cards, so this changes the approved Suggestions
layout. A tile keeps the rating first (four icon steps under the text) and puts Want to watch and Not interested as
icon-only buttons over the poster's corners, since a tile is too narrow for two labels. The switch is a pair of icon
radios kept on the device under `lantern.suggestions.view`. In the deck, up skips for the visit and saves nothing.
_Rejected:_ the deck alone, which shows one title at a time where the grid shows a screenful; labelled tabs for the
switch, where a view switch in a file or photo list is two icons; and `aria-pressed` buttons for it, since the
base-ui skill (rule 16) makes a view mode kept on the device a `RadioGroup`.
