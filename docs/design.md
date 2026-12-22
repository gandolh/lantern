# Design: Lamplight

The look of the Lantern page, as shipped on 2026-11-13. The owner approved the direction on the estate
redesign board; this document is recorded from what was built, not from the proposal. The decisions behind
it are in [decisions.md](../corpus/wiki/decisions.md), and how the stylesheet is put together is in
[web-app.md](../corpus/wiki/web-app.md).

Lamplight is a warm paper ground, one amber lamp, and a rating you can read without its colour. It is
used mostly on a phone, so every screen was drawn at 390 px first and widened.

## Ground and surfaces

Three levels, in both themes. Light is a cool gray page `#eceef1` with white cards (`#ffffff`) that carry a
one pixel hairline and a soft shadow. Dark is a near-black gray, `#111316`, where a card is a lighter surface
with a hairline and no shadow: elevation is a lighter surface, never a glow.

On 2026-11-29 the neutrals moved from the approved warm paper to gray because the owner asked for gray
backgrounds instead of beige (brief 23). They use the same grays as the estate's other gray apps. Text, the
amber and the state colours did not change.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `page` | `#eceef1` | `#111316` | the page, the top bar, the tab bar |
| `surface` | `#ffffff` | `#1d2024` | a suggestion, the verdict panel, the swipe card |
| `surface-sunk` | `#e2e5e9` | `#0b0c0e` | fields, the poster's ground |
| `control` / `control-hover` / `control-raised` | `#e3e6ea` / `#dcdee2` / `#ffffff` | `#2a2b2e` / `#323437` / `#3d3f43` | a rating bar at rest, quiet actions, the chosen filter tile |
| `line` | `#d5d9df` | `#34383e` | the one hairline |
| `outline` | `#7a7c80` | `#828588` | edges that must be seen: a field, a dashed empty box, keycaps |
| `focus` | `#1f53aa` | `#85ccff` | every focus ring |

## The lamp and the four steps

`accent` is the one amber (`#9c5300` light, `#fbc044` dark): links and the one primary button (Sign in).
Selected navigation and filters stay ink, so amber never marks a second meaning.

The four steps run from red to green and show their colour all the time: awful red, meh orange, good lime
and amazing green (about 25, 55, 115 and 150 degrees of hue), each with its own text colour for a chosen step
(`on-awful`, `on-meh`, `on-good`, `on-amazing`). A step at rest is a tint (its colour at 14% in the control
surface) with the step colour on the meter and a 2 px bottom edge, and ink text; a chosen step is solid. The
label and the one-to-four bar meter stay on every step, so colour is never the only cue.
In dark the chosen fills are about ten percent lower in lightness, so the brightest blocks on a page are
the posters, not the buttons.

The rating bar is four steps in one track, each a four-bar level meter over its word. Filled bars are ink
and empty bars a 30 percent tint, so the steps differ at arm's length with no colour at all. A chosen step
fills with its colour and its focus ring turns to its text colour.

## Type

Hanken Grotesk sets the text and Bricolage Grotesque (with its optical size axis) the titles and the
figures; both are self-hosted from `@fontsource-variable` at 5.3.0. Six sizes: 12, 14, 16, 20, 28 and 40.
Body is 16 on a 24 line. 12 is a tab label, keycap or caption; 14 facts and controls; 20 a card's name and
a section head; 28 a page title and a score figure; 40 a title page's name from 760 px. Facts are
tabular-figure; separators are hairlines, not middle dots.

## Shape

Radii: control 10, card 16, poster 6, pill 999. Spacing is Tailwind's 4 px scale. The breakpoint is 760 px
(`wide:`), and a list row turns horizontal at 900 px.

## The frame

A top bar from 760 px (the brand, five sections with an ink underline on the current one, the account at
the right) and a bottom tab bar below it, fixed, with a pill behind the current tab's icon. A title page
belongs to no section, so no tab is marked there.

## The screens

- **Suggestions.** No intro paragraph and no segmented control: under the heading, one muted `text-small` line, "All titles · Only films · Only series", the current one in bold ink (`aria-current="page"`) and the others plain links. `/` is all kinds, `/films` and `/series` are pages of their own, and the nav's Suggestions item is current on all three. The page shows the list as a grid or as a deck. Two icon radios at the right of the heading switch between them, a grid and a stack of cards named "Grid" and "Deck" by `aria-label` and `title`. The device keeps the choice under `lantern.suggestions.view` for All, Films and Series alike, and falls back to the grid when the key is unset or unreadable. There is no match percentage.
  - **The grid** (the default) fills a page up to 1120 px wide: 2 columns on a phone, 3 from 600 px, 4 from
    900 px and 5 from 1200 px, 12 px apart (16 from 760 px). A tile is a surface island (8 px padding, the
    hairline, the card shadow): the 2:3 poster at the 200 px size, linked to the title; the name in two lines
    at most (16 px display); the start year and the kind split by a hairline; one ellipsised muted line
    "Because you liked X", X a link in amber. Under it a four-step rating strip of icons only (the meter in
    its step's colour, 40 px high, named by `aria-label` and `title`). Over the poster's top corners sit two
    32 px round buttons on the page colour at 80 %, with a 44 px hit area: block (Not interested) on the left,
    bookmark (Want to watch) on the right. The strip and the corners are one picker per tile. A saved choice
    takes the tile out; a failed one keeps it with "That didn’t save. Try again." Loading shows ten
    poster-shaped blocks.
  - **The deck** is the Rate page's swipe card in a 760 px column. Right is Want to watch, left Not
    interested, and up skips to the next suggestion for this visit without saving. Keys 1 to 4, the arrows and
    Z do the same, and Undo sits at the right of the kinds line. The card is the Rate card with the line
    "Because you liked X" under the score; the deck asks OMDb for the plot of the card on screen and the next
    one only. Under the card come the caption "Seen it? Rate it." with block and bookmark as two quiet icon
    buttons at its right, then the rating bar with its keycaps. When its thirty titles run out the deck
    asks the server for the next ones, as the grid does, and says "Nothing left to suggest from what you
    rated. Rate a few more." only when the server has none.
- **A list row** (watchlist, ratings, search). From 900 px a row is horizontal: the poster, the facts and
  the note, then a 360 px column on the right: the caption "Seen it? Rate it." with Want to watch and Not
  interested as two small icon buttons (bookmark and block, 36 px square, 40 px on a phone, named by
  `aria-label` and `title`; the chosen one turns solid ink) at its right, and the rating bar under it. On a
  phone the row has 12 px padding and a 72 px poster, about 224 px a row. The title page's verdict uses the
  same arrangement.
- **A title.** The verdict sits beside the poster, under the name and above the plot. Below runs one
  full-width band: Scores on a surface card at two thirds (three figures split by hairlines) and Details
  on a card at one third, stacked on a phone. A title with no poster gets a tile with its name set in type
  on one of six tints, picked from its id so it keeps its colour; never an initial, never a picture.
- **Rate.** A 760 px column. On a wide page the poster sits beside the facts and plot with the next card
  peeking behind, the keycaps for 1 to 4 and Z show, and the three actions are icon beside word. Under
  480 px the actions are icon over word, 56 px tall. On a phone the rating bar and actions are pinned just
  above the tab bar, the swipe hint sits under the card and the credit line is below the fold. The swipe,
  its thresholds and the keys are unchanged; the drag stamp is sentence case.

## The screens nobody drew

Given the same tokens and patterns, with no layout of their own: the watchlist and the ratings (the list
row above, the tabs as control chips with ink for the chosen one), search (a field on
`surface-sunk` with an `outline` edge), the account (a column of surface cards, the theme as radio dots,
Sign out a plain control), sign-in and the gate's states (a surface card, the lantern mark, a field error
in `danger` with its icon), not found, and the undo notice (a float with a check, a link and the title).

## States

Loading is today's line with a still sketch of the rows to come: never a shimmer. Empty is a dashed
`outline` box. An error is a line with an icon and, where it can be retried, a Try again button; no state
rests on colour alone.

## Motion

Only the swipe card moves: it follows the pointer and leaves by a short transform. With reduced motion it
leaves with no transition at all. Nothing else animates or transitions.

## Copy

Unchanged in meaning. The approved changes: hairline separators in place of middle dots, genres on their
own line, a range reads `2010 to 2013` (a running series reads `2019 to now` since the unslop pass of 2026-12-05),
the drag stamp in sentence case, icons in place of the arrows glued to "Not interested", "Skip" and "Want to watch",
and typographic apostrophes. A missing score reads `none` (a dash until 2026-12-05) and the credit line is word for
word.
