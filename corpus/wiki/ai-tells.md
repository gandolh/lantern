---
summary: What an unslop pass would change in Lantern's UI text and look, researched 2026-12-01 (brief 24, nothing changed). The words are nearly clean (6 Change, 3 Owner, 17 Keep of 26 findings; no AI vocabulary, no em dash, no exclamation mark, no emoji). The look is clean too (detector 0 hits on 56 files, with and without config; 13 judged findings, 12 Keep, 1 Owner, 0 Change). Built 2026-12-05 as brief 31, all four owner calls kept.
updated: 2026-12-05
---

# AI tells in Lantern's text and look

Research for [brief 24](../briefs/done/24-find-the-ai-tells-in-the-ui-text.md). Nothing outside `corpus/` changed. The six
Change findings (ten lines) for the words are in [the todo](../todos/unslop-the-ui.md). The owner approved them on 2026-12-05 and
[brief 31](../briefs/done/31-unslop-the-ui.md) built them, keeping all four owner calls as recommended. Quoted strings
below are copied from the source as of 2026-12-01, so they keep the source's curly apostrophes.

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | UI strings read (hand count; each ternary branch and template literal once) | about 220 |
| Words | Files read | 26 in `web/src/` plus `web/index.html`; 9 server and shared files read at their message sites |
| Words | Findings | 26: 6 Change, 3 Owner, 17 Keep |
| Words | Change and Owner, by pattern | 11 (synonyms, one fact in two forms): 4. 13 (dashes): 2. 19 (curly quotes): 1. 27 (vague, no cause): 2 |
| Look | Files given to the detector, all of kinds it scans | 56 (35 `.tsx`, 19 `.ts`, 1 `.css`, 1 `.html`) |
| Look | Detector hits, by rule | 0 (none in any rule), with config and with `--no-config` |
| Look | Judged findings | 13: 0 Change, 12 Keep, 1 Owner |

Lantern has little slop. The words are short and say a cause and a next step. The only mechanical tells are the curly
apostrophes the board chose, two en dashes used as a range end and as a blank, and a few names that drift. The look
was reviewed on the board and the code follows it. The only drift from the approved design is the gray ground, which the
owner ordered on 2026-11-29, and one vote count missing its word.

## What was searched

- **Words.** `web/src/`, `web/index.html`, and the server's `fail()` sites and error classes in `server/src/plugins/`,
  `server/src/features/` and `shared/src/pool.ts` (the credit text). Not searched: tests, comments, the corpus, seed
  data. Titles, plots and credits are OMDb and IMDb data. Lantern has no web manifest and no meta description, so
  there was nothing to read there.
- **Greps.** `—`, `–`, `…`, `“ ” ‘ ’`, `!` inside strings, emoji ranges, the AI vocabulary (the skill's lists plus
  additionally, crucial, delve, enhance, seamless, robust, leverage, utilize, empower, elevate, unlock, journey,
  vibrant, effortless, powerful) and the UI phrases (`Oops`, `Whoops`, `Uh oh`, `Successfully`, `Something went wrong`,
  `Please `, `Welcome to`, `Get started`, `Let's`, `Click here`). The AI vocabulary, UI phrases, exclamation marks and
  emoji matched nothing. Then every UI file was read, and every thing the interface names was listed with its names.
- **Look.** On 2026-12-01, from the repo root:
  `node <run folder>/impeccable/scripts/detect.mjs --json web/src web/index.html`. Stderr was empty, so it did not run
  degraded. Result `[]`. Again with `--no-config --no-design-system --no-inline-ignores`: `[]`. The repo has no
  impeccable config file and no `DESIGN.md`, so both runs loaded the same rules. The detector scans `.html`, `.css`,
  `.jsx`, `.tsx`, `.js`, `.ts`, `.vue`, `.svelte` and `.astro`, so all 56 files were in scope (13 are tests). Lantern has
  no PHP or other template. `looks.ts`, which holds the shared class strings, was also read by hand. The JSON stayed
  in the session scratchpad. Then the stylesheet, `looks.ts` and the screens' components were read by hand against the
  product slop test, and `design/estate-redesign/` (README, critique, board notes, canvases) was read for rulings.
- **Left out.** Rendered checks (contrast at real sizes, overflow, motion) need a running app.

## The words, before and after

Change findings (all in the todo):

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/format.ts:18` | `` `${title.year}–` `` (a running series reads "2019–") | `` `${title.year} to now` `` | 13 |
| `web/src/TitlePage.tsx:254,257,258` | `"–"` when IMDb, Rotten Tomatoes or Metacritic has no score | `"none"` | 13 |
| `web/src/ListPage.tsx:133` | ` That didn’t work. Try again.` (an undo that failed) | ` Couldn’t undo. Try again.` | 11, 27 |
| `web/src/ListPage.tsx:157` | `No longer in Lantern’s title list` | `No longer in Lantern’s list` | 11 |
| `web/src/AccountPage.tsx:93` | `Couldn’t read the title list.` | `Couldn’t read Lantern’s list.` | 11 |
| `web/src/SearchPage.tsx:62` | `Type a title. Lantern searches its own list of IMDb’s best-known films and series.` | `Type a title. Lantern searches its own list of films and series with a thousand IMDb votes or more.` | 27 |
| `web/src/CardFace.tsx:54` | `({votes(title.votes)})` (reads "(704K)") | `({votes(title.votes)} votes)` | 11 |

Why each one:

- **Dashes.** The board dropped the en dash from ranges ("2010 to 2013") but not from the open range, which it never
  drew. A bare "–" as a blank score reads as nothing to a screen reader.
- **One failure, two wordings.** An undo that fails says "That didn’t work. Try again." on the Ratings and Watchlist
  pages and `Couldn’t undo "…". Try again.` at `web/src/RatePage.tsx:137`. The list notice already names the title, so
  the short form is enough.
- **One list, three names.** The empty state, the missing title and the nothing-found line all call the pool "Lantern’s
  list" (the board draws the first two). `ListPage.tsx:157` calls it "Lantern’s title list" and `AccountPage.tsx:93`
  "the title list" (`Couldn’t read the title list.`). The glossary calls it the pool, which no screen says, and its
  `_Avoid_` lines rule out none of these wordings. The proposal uses the drawn one.
- **A vague word where a number exists.** "best-known" is the 1,000-vote cut the next message states
  (`SearchPage.tsx:73`, `DEFAULT_MIN_VOTES = 1000` in `server/src/features/pool/import.ts:6`). The proposed text is
  17 characters longer because today's hides the threshold. The 1,000 is the import's default (`--min-votes` sets it, and the Account page shows the real figure); line 73 already hardcodes it.
- **Drift from the design.** The board draws "IMDb 7.0 (704K votes)" on the Rate card. The code drops "votes".

Keep rows (each with its reason):

| File and line | Text | Reason |
|---|---|---|
| `web/src/RatePage.tsx:202` | `Seen it? Rate it. Not seen it? Swipe right to save it, left if it’s not for you, up to skip.` | Word for word on the board's Rate screens |
| `web/src/RatePage.tsx:259-260` | `No more cards{…}: every title in Lantern’s list has a verdict or was skipped.` | Drawn on the direction sheet; the colon is not a mechanical tell |
| `web/src/SuggestionsPage.tsx` | "Rate a few titles you liked…", "Rate some cards or search for a favourite. Not interested isn’t a rating…", "Nothing left to suggest…" | Drawn word for word on the suggestions comps and the direction sheet. The opening paragraph ("From the genres, directors and writers…", " Built on N ratings.") is removed: the owner asked on 2026-12-02, [brief 28](../briefs/done/28-suggestions-has-routes-for-films-and-series-and-no-narrative.md) |
| `web/src/TitlePage.tsx:30,40,42` | `Couldn’t load this title`, `Not in Lantern’s list` and its body | Drawn on the direction sheet |
| `web/src/Shell.tsx:55` | `Lantern, for rating films and series and finding the next one.` | Drawn in every proposed comp's footer |
| `web/src/ListPage.tsx:129` | `{title} was cleared` or `is now good` | "is now good" is drawn; "was cleared" is the same form |
| `web/src/StatePicker.tsx:9-14`, `RatePage.tsx:19-21` | Awful, Meh, Good, Amazing, Not interested, Want to watch, Skip | The owner's four steps and two states (decisions, 2026-11-04) |
| `web/src/States.tsx:9` and nine more | `Loading…`, `Dealing…`, `Loading the details…`, `Loading the plot…`, `Signing in…`, `Opening Ward…` | The board draws `Loading…`, `Dealing…`, `Loading the details…`; the rest share the form and name a real wait |
| `web/src/TitlePage.tsx:128` and `TitleRow.tsx:38` | "from 218K votes" on the title page, "(218K votes)" on a row | Both drawn that way; two layouts, one fact |
| `web/src/messages.ts:3-87` | 26 sign-in and account messages | Plain, each names the cause and the next step. "isn’t set up right on this server" (lines 37, 54, 81) says what is wrong |
| `web/src/LoginPage.tsx:55` | `Sign in to rate, keep your watchlist and get suggestions.` | A list of three real things the app does, not padding |
| `web/src/TitlePage.tsx:191-194` | The three record errors | Each names the cause (key, daily limit, no answer) |
| `web/src/ListPages.tsx:19,75,78` | `Nothing on your watchlist yet.`, `No ratings yet.`, `Nothing marked not interested.` | Plain empty states with a next step |
| `shared/src/pool.ts:4` | `Information courtesy of IMDb (https://www.imdb.com). Used with permission.` | IMDb's required wording; drawn on the board |
| eight `document.title` lines | `Rate · Lantern` and the like | A separator in a page title, not a meta line |
| aria labels | `Lantern, home`, `Sections`, `Genres`, `Suggested titles`, `Poster of {title}`, `Which ratings`, `Kind`, `Theme` | Short labels, each one name for one thing |
| `server/src/features/titles/routes.ts:48` | `this title isn't in Lantern's title list` | The title page catches this 404 and shows its own text, so it never reaches the screen |

## The look, before and after

The detector had nothing to rule on, so these are the hand-read findings.

| File and line | What is there | Verdict | Rule or test point |
|---|---|---|---|
| `web/src/looks.ts:11`, `TitleRow.tsx:20`, `LoginPage.tsx:50` | Cards with a 1 px `border-line` and `shadow-card` (a 14 px soft shadow in light) | Owner (below) | Thin border with a wide soft shadow |
| `web/src/RatePage.tsx:190` | The card peeking behind the current one | Keep: the critique ruled the `nested-cards` hit a false positive; the board draws the peek | Cards in cards |
| `web/src/TitlePage.tsx:144` | The rating bar inside the verdict card | Keep: critique ruled it, and the verdict panel is a stated strength | Cards in cards |
| `web/src/SwipeCard.tsx:93` | A tilted bordered stamp while dragging | Keep: gesture feedback, sentence case as the board decided; motion is `motion-safe` ease-out, no bounce | Gratuitous motion |
| `web/src/AccountPage.tsx:34,58,89` | Three section cards, one holding only the theme control | Keep: not drawn, but a heading over a settings group is the standard form | Invented affordance |
| `web/src/LoginPage.tsx:51`, `AuthGate.tsx:22` | Lantern mark beside the `Lantern` heading | Keep: a logo lockup inline, not an icon tile stacked over a heading | Icon tile over heading |
| `web/src/Shell.tsx:72` | Icon in a pill over the label in the tab bar | Keep: drawn, a standard tab bar | Icon tile over heading |
| `web/src/Facts.tsx:9`, `TitlePage.tsx:269` | A one-sided hairline between facts and between scores | Keep: a separator, not a card accent; the board asked for hairlines in place of middle dots | Side border |
| `web/src/Poster.tsx:42` | A typed tile with an inset frame when a title has no poster | Keep: drawn, the title set in type, never a fake picture | Decorative illustration |
| `web/src/looks.ts:8`, `TitlePage.tsx:271` | Bricolage on section heads and score figures | Keep: the board's note sets titles and figures in it | Display font in labels |
| `web/src/styles/index.css:33` | A cool gray ground, not the approved warm paper | Keep: the owner ordered it on 2026-11-29 ([decisions](decisions.md), "Gray neutrals instead of the warm paper") | Drift from design, ruled |
| `LoginPage.tsx:66,88`, `LinkWard.tsx:29` and `SearchPage.tsx:47` | The same input class string three times; the search field is 48 px, the others 44 | Keep: identical, not inconsistent; the search field is the page's main control | One control styled three ways |
| `web/src/looks.ts:3` | The undo notice with a 28 px float shadow | Keep: drawn as the sheet's `float` | Border and shadow |

Searched and not found: gradient text, glows or halos, purple-to-blue palette (the accent is amber), eyebrow chips,
numbered section labels, bounce or pulse, all-caps body text, emoji used as icons (`web/src/Icons.tsx` is custom SVG). Title case: the grep found only proper names (`Rotten Tomatoes`, `Link Ward`).

## Owner calls

1. **Curly apostrophes.** 35 source lines in 9 files use `’` (11 of them in `messages.ts`). The board chose them on
   purpose ("straight apostrophes (now typographic, in every line)", in the board's copy-changes note), and the skill's pattern 19 says straight. The same
   strings keep straight double quotes (`SearchPage.tsx:73`, `ListPages.tsx:21`, `RatePage.tsx:122,137`).
   - Keep curly: the approved design, six test lines already assert them (`web/e2e/states.spec.ts:33,74,81,109,151`,
     `web/src/StatePicker.test.tsx:60`), and the server's straight apostrophes never reach the screen.
   - Go straight: follows the skill, and the same edit moves those six test lines.
   - Recommendation: keep curly. The owner approved it, and it only shows in UI text, which the board set.
2. **"Look" or "Theme".** `AccountPage.tsx:60` heads the card "Look"; the group inside it is named "Theme"
   (`ThemeSwitch.tsx:11`, asserted in `ThemeSwitch.test.tsx:27`). One thing, two names.
   - Rename the heading to "Theme": the card then reads "Theme" over a "Theme" label.
   - Keep "Look" as the section and "Theme" as the control.
   - Recommendation: keep. Renaming gives a doubled word, and the cost of the split is small.
3. **Server wording that reaches the screen.** `server/src/plugins/errors.ts:30,35` sends `Lantern hit an error; see its
   log`, and `web/src/api.ts:56` builds `${path} answered ${res.status}` when the body is not an error object. Pages show
   these after "Couldn’t load suggestions." and similar.
   - Keep: this is a one-owner app, and the text names where to look.
   - Reword to a plain "Something broke on the server. Try again." with the detail only in the log.
   - Recommendation: keep. The owner reads the log, and the reworded text would hide the cause.
4. **Cards with a border and a soft shadow** (look). The tell is in the detector family, the board draws it, and its
   floor needs it (its contrast note has the card edge carried by the line and, in light, the shadow).
   - Keep the border and shadow as approved.
   - Drop the light-mode shadow and rely on the line.
   - Recommendation: keep. Changing a drawn look is the owner's call and the line already does the work.

## What the pass would do

- **Files.** `web/src/format.ts`, `TitlePage.tsx`, `ListPage.tsx`, `AccountPage.tsx`, `SearchPage.tsx`, `RatePage.tsx` and
  `web/src/format.test.ts` (line 16 asserts `"2019–"`). Owner call 1, if taken, adds the files in that row.
- **Tests and selectors.** Only `format.test.ts:16` moves. No e2e spec or unit test asserts the other strings (greps over `web/src` and `web/e2e` for each one).
- **Deploy.** Web only: `node cli.ts lantern deploy` from vps-deploy.
- **Size.** Sonnet, one commit for the six Change findings and the test line. `npm run check` once at the end.
