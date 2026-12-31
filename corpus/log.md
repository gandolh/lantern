# Log

## [2026-10-27] start | Folder and brief 01

The owner asked for a local folder for an app like taste.io: pick a film, rate how much you liked
it, and get suggestions from what you liked and watched. The remote repository comes later.
[Brief 01](briefs/done/01-research-taste-io-and-the-first-version.md)
is research and ends in a proposed first version; the grill comes when work starts.

## [2026-10-27] name | Lantern

The folder started as "matinee", a working name. The owner picked Lantern the same day, in line
with the other apps' names (satchel, postern, atrium, almanac): the magic lantern was the
projector before cinema.

## [2026-10-28] research | Brief 01 started, stopped partway

A full-auto run started brief 01 and stopped when the session ran out. taste.io answers every
direct read with a Cloudflare check, so its layout came from the Wayback Machine's index and its
features (four-step scale awful/meh/good/amazing, about 20 ratings before suggestions, a match %,
streaming filter) from news coverage. The owner's stack was read from Shelfmark. Findings and a
starting grill list are in [wiki/research.md](wiki/research.md); the data sources, suggestion
methods, rating scales and the proposal are left. No key was registered or used. The brief stays
in todo/ with a note.

## [2026-11-02] maintenance | Briefs reset

Part of an estate-wide reset in which every repo folded its done briefs into its wiki and restarted
numbering at 01. Lantern had none done, so brief 01 keeps its number. [wiki/status.md](wiki/status.md)
gives a dated line per area instead of one per brief, and [CLAUDE.md](CLAUDE.md) gains the rule that
code comments don't cite brief numbers.

## [2026-11-04] decision | The owner registers TMDB and OMDb keys

In a grill, after reading what each costs: both are free for a personal app. The owner registers a
TMDB account and an OMDb key and puts them in `.env` as `TMDB_API_KEY` and `OMDB_API_KEY`; brief 01
resumes with real calls then. TMDB's licence forbids AI or machine-learning use of its data, so the
suggestions stay plain scoring. The terms, with links and the date read, are in
[wiki/research.md](wiki/research.md).

## [2026-11-04] done | Brief 01: research closed, the first version in briefs 02-11

The owner's grill answered brief 01's questions: one user; on the VPS with Ward and local
accounts at `/lantern/` and `/lantern-api/` (ports 5180 and 8810), no background work; films and
series rated once per show; four steps plus not interested and want to watch; English only; no
where-to-stream; suggestions from TMDB's recommendations ranked by a plain taste profile, with
reasons and no match %; rating cards; OMDb scores on the title page; TMDB's credit and six-month
cache rule. Recorded in [wiki/decisions.md](wiki/decisions.md), with
[wiki/glossary.md](wiki/glossary.md) and [wiki/overview.md](wiki/overview.md). The TMDB and OMDb
docs were read for the endpoints the build needs ([wiki/sources.md](wiki/sources.md)); no real
call yet. Briefs 02 to 11 written, ordered so 02-06 need no key. The corpus gained a lint script.
See [briefs/done/01-research-taste-io-and-the-first-version.md](briefs/done/01-research-taste-io-and-the-first-version.md).

## [2026-11-04] done | Brief 02: the skeleton

npm workspaces `shared`, `server` and `web` on Wicket's pins. The server reads its settings
(port 8810, `/lantern-api`, `/lantern/`), opens the SQLite file with versioned migrations, and
answers `GET /v1/health`; the page has its frame (top bar on wide screens, tab bar on the phone)
and five placeholder sections on Vite's port 5180. Walked in a browser at desktop and phone
widths. See [briefs/done/02-skeleton.md](briefs/done/02-skeleton.md) and
[wiki/architecture.md](wiki/architecture.md).

## [2026-11-04] done | Brief 03: sign-in

ward-auth 0.7.0 vendored from Ward's built library (byte-identical to Wicket's copy, no change in
the Ward repo). Local accounts from `npm run seed -w @lantern/server`, Sign in with Ward when the
five `WARD_OIDC_*` are set, no sign-up or rename; every `/v1` route but health needs a session,
and writes refuse other sites. The login page, the gate (which returns to the page you were
headed for) and the account page. Local sign-in walked in a browser; Ward not, since `.env` had
no Ward lines yet. See [wiki/sign-in.md](wiki/sign-in.md) and
[briefs/done/03-sign-in.md](briefs/done/03-sign-in.md).

## [2026-11-04] done | Brief 04: states

`title_states` (one state per user and title: a rating, not interested or want to watch) and
`card_skips`, with no TMDB facts in either, so the six-month cache rule never reaches the
owner's ratings. Routes to set, clear, list (newest first, cursor-paged) and count, and to skip
and unskip. See [wiki/data-model.md](wiki/data-model.md) and
[briefs/done/04-states-store.md](briefs/done/04-states-store.md).

## [2026-11-04] done | Brief 05: the TMDB and OMDb clients, the cache, the poster proxy

The server's door to the sources: one queue per source, single flight, a 429 retry, errors that
never carry a key, and TMDB's key read as either kind. Lenient readers keep only what Lantern
shows or scores. The cache serves fresh rows, refreshes stale ones on use, and never serves
TMDB data past 180 days; OMDb answers are kept once found. Posters come through
`/v1/images/:size/:file`. Built and tested on hand-written fixtures only: the live check,
`npm run sources:check -w @lantern/server`, waits for the keys. See
[wiki/source-calls.md](wiki/source-calls.md) and
[briefs/done/05-tmdb-and-omdb-clients.md](briefs/done/05-tmdb-and-omdb-clients.md).

## [2026-11-04] done | Brief 06: the container and the owner's setup

One container, `lantern-api`, from `infrastructure/` (compose project `lantern`, loopback 8810,
`/data` bind-mounted). `docs/owner-setup.md` holds the Ward registration, the three secrets by
name, the vps-deploy stack table and the owner's steps. The compose file parses; the image was
not built on the shared machine. Everything that needs no key is now built; brief 07 waits for
the keys. See [briefs/done/06-container-and-owner-setup.md](briefs/done/06-container-and-owner-setup.md).

## [2026-11-04] pause | The owner drops TMDB; replan in progress, run paused

Later on 2026-11-04 the owner said "Drop tmdb, keep only omdb", and chose OMDb plus IMDb's free
non-commercial data files to fill the gap (a title pool for search, the cards and the
suggestions). The owner then paused the run. Where it stands, for the resume:

- **Done and committed:** briefs 01-06 (`60179cd`, `7679b40`, `79e992a`, `f5df29c`, `ddca44f`,
  `1b1c067`). Brief 05's TMDB client is still in the code and is to be removed.
- **In progress, not committed (left in the tree):** the replan. Edited: `wiki/decisions.md`
  (the TMDB entries marked superseded, a "Revisited" section with the owner's words and five new
  entries), `wiki/sources.md` (rewritten for IMDb's files and OMDb, with IMDb's terms and credit
  line read 2026-11-04), `wiki/overview.md` (the new plan, briefs 07-14), `wiki/glossary.md`,
  `wiki/research.md` (a note), and the new `wiki/titles.md` (the pool, as planned).
- **Left of the replan:** rewrite briefs 07-11 and write 12-14 as `wiki/overview.md`'s table
  lists them (07 drop TMDB: IMDb ids, the full OMDb record, posters from OMDb; 08 the pool
  import; 09 search over the pool; 10 cards; 11 suggestions; 12 watchlist and ratings pages; 13
  the title page and the first real OMDb calls; 14 README); drop `TMDB_API_KEY` from
  `.env.example`; update `wiki/status.md`; regenerate the index and lint; commit; run
  `brief-board sync` from /tmp.
- **Then build** 07 to 14 in order. The owner has created `.env` with `OMDB_API_KEY` (the Ward
  lines are empty), so brief 13 can make real OMDb calls; `.env` is the owner's and is never
  edited.
- **Choices so far:** vote threshold 1,000 IMDb votes, to be checked against the counts the
  real import prints at 500, 1,000, 2,000 and 5,000; `tvMovie` kept, as a film; no OMDb search
  fallback in the first version (search covers the pool only; listed under "Later"); the pool's
  size is unknown until the one real import runs (not run yet). States move to IMDb ids through a
  new migration that drops and recreates `title_states` and `card_skips` and drops `tmdb_cache`
  (no real data exists yet).

## [2026-11-04] decision | TMDB dropped: OMDb plus IMDb's files; briefs 07-14 rewritten

The owner: "Drop tmdb, keep only omdb", then chose IMDb's free non-commercial files to fill the
gap OMDb leaves (rejected: OMDb plus Wikidata, and OMDb alone). [wiki/decisions.md](wiki/decisions.md)
marks the TMDB entries superseded and adds a "Revisited" section: OMDb and IMDb's files, a title
pool imported by hand, titles keyed by IMDb id, OMDb asked only for what is shown, suggestions
ranking the pool. IMDb's terms read the same day: personal and non-commercial use, and a credit
line ([wiki/sources.md](wiki/sources.md), [wiki/titles.md](wiki/titles.md)). Briefs 07-11 were
rewritten in place and 12-14 added: 07 drop TMDB, 08 the pool import, 09 search, 10 the OMDb
title page (the first real calls), 11 cards, 12 suggestions, 13 lists, 14 README.
`TMDB_API_KEY` is gone from `.env.example`. The owner resumed the paused run; `.env` holds
`OMDB_API_KEY`.

## [2026-11-04] done | Brief 07: TMDB out; IMDb ids, the OMDb record, posters from OMDb

Brief 05's TMDB client, cache and poster route removed, with `TMDB_API_KEY`. Migration 3
rebuilds the states on IMDb ids and keeps OMDb's whole record per title (found for good, not
found 30 days, a refusal never). Posters come through `/v1/posters/:id`, for titles whose
record is kept, never asking OMDb. Fixtures only. See
[wiki/source-calls.md](wiki/source-calls.md) and
[briefs/done/07-drop-tmdb-imdb-ids-omdb-record.md](briefs/done/07-drop-tmdb-imdb-ids-omdb-record.md).

## [2026-11-04] done | Brief 08: the title pool, imported from IMDb's files

`npm run titles:import -w @lantern/server` (in the container `node server/dist/pool/cli.js`)
streams `title.ratings`, `title.basics` and `title.crew` and replaces the pool in one
transaction. Films (with `tvMovie`) and series with 1,000 votes or more: 65,732 titles on
2026-11-04, 32 s, 14.5 MiB. The one real run peaked at 665 MiB because kept fields pinned their
read chunks (V8 sliced strings); copying them cut a synthetic run from 565 to 246 MiB. IMDb's
credit line is in the footer and on the account page. See [wiki/titles.md](wiki/titles.md) and
[briefs/done/08-title-pool-import.md](briefs/done/08-title-pool-import.md).

## [2026-11-04] done | Brief 09: search over the pool, the state picker, the title page

`GET /v1/search` and `GET /v1/titles/:id` read the pool only. The search page (query in the
address, a kind filter), the state picker (tap again to clear) and a title page from the pool's
facts. Walked on the real pool. See
[briefs/done/09-search-over-the-pool.md](briefs/done/09-search-over-the-pool.md).

## [2026-11-04] done | Brief 10: the title page with OMDb, the first real calls

`GET /v1/titles/:id/record`, the only route that asks OMDb, and the title page with OMDb's
poster, plot, people and three scores. The live check matched the reader; OMDb's poster URLs
had changed form, so the large size now swaps any Amazon modifier for 760 pixels. Three real
OMDb calls in all. See [briefs/done/10-title-page-with-omdb.md](briefs/done/10-title-page-with-omdb.md).

## [2026-11-04] done | Brief 11: the rating cards

`GET /v1/cards` deals the pool's most-voted unmarked titles; the cards page asks OMDb for the
card on screen and the next only. Swipes are for titles not seen (right want to watch, left not
interested, up skip), ratings are taps; Undo and keys. Walked with pointer drags on an emulated
phone; six OMDb calls. See [briefs/done/11-rating-cards.md](briefs/done/11-rating-cards.md).

## [2026-11-04] done | Brief 12: suggestions from the pool

The home page ranks the pool by a taste profile of genres, directors and writers, likes and
dislikes both, with "Because you liked X". The first real run showed a series' episode crowd
swamping everything, so each title's weight is now spread over its features of a kind. About
40 ms per request. See [wiki/suggestions.md](wiki/suggestions.md) and
[briefs/done/12-suggestions.md](briefs/done/12-suggestions.md).

## [2026-11-04] done | Brief 13: the watchlist and ratings pages

`GET /v1/lists/:list` joins the states with the pool (or OMDb's kept record for a title the
import dropped). The watchlist and the ratings pages, with tabs and counts, changes in place and
Undo. See [briefs/done/13-watchlist-and-ratings-pages.md](briefs/done/13-watchlist-and-ratings-pages.md).

## [2026-11-04] done | Brief 14: the README and the docs; the first version is built

The README describes Lantern as built, with IMDb's credit and OMDb's, and local development
including the title import. `docs/owner-setup.md` was checked against the code for the
vps-deploy stack: `lantern-api` on loopback 8810, data at `/data`, two secrets, the seed and the
import as `node server/dist/…` inside the container. Briefs 01 to 14 are done; nothing is
deployed. See [briefs/done/14-readme-and-docs.md](briefs/done/14-readme-and-docs.md) and
[wiki/status.md](wiki/status.md).

## [2026-11-10] todo | Briefs 15-18: the estate's three calls, specified for Lantern

Four briefs for the owner's calls of 2026-11-09, written from measurements on a scratch copy:
15 the house style and harness (Prettier churn by width, 5 `erasableSyntaxOnly` errors, 29
non-null `!`, 4 other typed-lint findings, a missing `pretest`: 10 of 18 test files fail on a
fresh clone), 16 Base UI by the conventions (declared but unused; three hand-built widget kinds
to adopt; no bump brief since 1.9.0 is pinned), 17 the web app to Tailwind (21 token names in 38
definitions, a 15 px root with rem type, the 760 px breakpoint), 18 the server in the code
structure (17 routes, four copies of the repo-root and `.env` read, `connectionTimeout` sized for
OMDb). `.claude` and `scripts` added to `.planned-roots`. See [briefs/todo/](briefs/todo/) and
[wiki/status.md](wiki/status.md).

## [2026-11-10] brief | Briefs 15-18 revised to the owner's answers; brief 19 added

The owner's grilling of 2026-11-10 answered the open questions the briefs were built on. Brief 15:
`house-style` is vendored (no git dependency, so the Dockerfile is untouched), Prettier width 120
(201 lines in 50 files as the one-off reformat, replacing the 150 default). Brief 16: Lantern
adopts Base UI (Q22); the kind filter is a `RadioGroup`, the state picker a guarded `ToggleGroup`
that still allows clearing, the ratings tabs `Tabs`; jsdom only for the guarded wrapper. Brief 17:
family token names `page`, `surface`, `ink`, `accent`, `line`, `danger`, a Light / Dark / System
switch on `data-theme` (light first, with the `theme-color` meta following it), the 15 px on
`body` with px type tokens, "close enough" parity. Brief 18: the poster route is exempt from
response schemas with a `conventions.json` entry, the CLIs sit beside their feature, the test
decorators go (`buildTestApp`, plugin options), the start command is Lantern's own (Q1), and the
26 s record route keeps its `connectionTimeout` of 45 s. Brief 19 is new: a redesign with Hallmark
on the estate board. Work happens on `main`, with no PRs. Nothing was changed outside `corpus/`.

## [2026-11-11] brief | 15: the house style and the quality harness

Adopted house-style 1.0.0 (vendored, `npm run house-style:sync`), Prettier at 120 (52 files, 856 lines
in, 199 out, in one commit), the two tsconfig flags (5 parameter properties became fields), the house
ESLint config (16 source `!`, 3 needless casts and 1 open-union switch fixed; 12 test `!` and 6
`process.env` reads left as warnings), `check`, `check:fast`, `check:conventions` (knip,
dependency-cruiser strict with no violation, the two checkers `--warn-only`), `pretest`, the root
`CLAUDE.md` and `.claude/rules/`. `check` 31 s, `check:fast` 5.6 s warm. Details in the brief's outcome note.

## [2026-11-11] brief | 16: Base UI by the conventions

The kind filter (one `KindFilter` over a `RadioGroup` wrapper, four copies gone), the state picker (a
guarded `ToggleGroup`, one Tab stop per picker) and the ratings tabs (`Tabs`, arrows choose) moved onto
Base UI wrappers in `web/src/components/ui/`. The `/rate` key guard lives in `web/src/keys.ts` and skips
radio groups and tab strips. `@base-ui/react` is now imported, so knip's expected-unused entry is gone.
jsdom and Testing Library added for the wrapper, picker and guard tests; 122 tests. Screenshots before and
after matched pixel for pixel at both widths, light and dark. `check-base-ui` reads one finding (rule 5,
the stylesheet's place), brief 17's. Details in the brief's outcome note and [web-app](wiki/web-app.md).

## [2026-11-11] brief | 17: the web app to Tailwind, and a theme switch

The page moved from one plain stylesheet to Tailwind 4.3.5 utilities, in one stylesheet
(`web/src/styles/index.css`), on the family's token names with Lantern's values and a named type scale
(the 15 px on `body`). Light and dark pixel-matched the old page at 1280 and 390 px; the Light / Dark /
System switch is on the account page (light first; `data-theme`, a boot script, `localStorage`). New
`Button` wrapper; `check-base-ui` strict at 0; ESLint `better-tailwindcss` on. Built CSS 11.69 kB (3.24
gzip) before, 26.72 kB (6.04 gzip) after; JS 364.02 kB (111.73 gzip) before, 400.62 kB (123.44 gzip)
after. Details in the brief's outcome note and [web-app](wiki/web-app.md).

## [2026-11-11] brief | 18: the server in the house code structure

`index.ts` became `server.ts` (`close-with-grace`, `connectionTimeout` 45 s, `requestTimeout` 30 s,
`keepAliveTimeout` 125 s, `trustProxy` loopback plus `AUTH_TRUSTED_PROXIES`); `config.ts` is the one reader of
the environment (`repoRoot()`, `loadEnvFile()`, `resolveDbPath()`, `loadSeedConfig()`), four copies of the
`.env` read are gone and `no-process-env` is an error. The errors and the session guard are `fastify-plugin`
plugins; eight feature folders under `server/src/features/`, used through their indexes, with the pool import
and source check CLIs beside their features (`node server/dist/features/pool/cli.js`). Every route declares
its schemas through the zod type provider (the poster route has no response schema); `parse()` is deleted;
tests build the app with `buildTestApp` and no decorator is left. `check-structure` went from 39 findings
(rule 1: 1, rule 3: 6, rule 6: 32) to 0, strict, with two exceptions; dependency-cruiser stays in
`check:conventions` and fails a deliberate cross-feature import. Before and after JSON of 69 replies on made-up
titles: byte-identical except the list rows (keys in the schema's order, same JSON), a request with no body
(the message says "received null" where it said "received undefined"), and an unknown list with an unknown
query key (400 where it was 404). No field was dropped: nothing leaked. A 20 s record request completed under
the 45 s timeout and was cut at 10 s. Details in the brief's outcome note and [architecture](wiki/architecture.md).

## [2026-11-13] decision | The redesign direction "Lamplight" is approved

The owner approved the redesign direction "Lamplight" on the estate redesign board, with every question on the
board standing as proposed: meh moves from ochre to a stone blue-grey, suggestions become one ranked column of
horizontal cards, and Lamplight is Lantern's direction. Brief 19's build starts: the tokens first, then one
commit per screen.

## [2026-11-13] brief | 19: the redesign, Lamplight

Built the approved redesign. The tokens first (the warm palette tuned, meh a stone blue-grey, six sizes in
Hanken Grotesk and Bricolage Grotesque, self-hosted), then the shell, suggestions as one ranked column of
horizontal cards, the rate page, a title, and the screens the board never drew (watchlist, ratings, search,
account, sign-in, the gate, not found, the undo notice). The rating bar is four level meters over their words.
Contrast is measured by a test over the tokens (4.59 / 3.31 light, 4.72 / 3.81 dark at the minimum); Playwright
1.63.0 specs cover the focus ring, reduced motion, 390 px overflow, the theme switch and the swipe card.
Compared with the comps by rendering both: 0.1 to 0.6% of pixels differ. Details in
[docs/design.md](../docs/design.md) and the brief's outcome note. Deploy: the static client only.


## [2026-11-19] brief | 20: Link Ward asks for the password

Vendored ward-auth 1.1.0 into both copies (0.7.0 before). The account page got a "Current password"
field beside Link Ward; a wrong password or too many tries shows beside it. New server tests cover the link
without, with a wrong and with the right password; a web test covers the call and the message. Deploy: server
and web.

## [2026-11-20] maintenance | The redesign's board page copied into the repo

The estate redesign board is a private canvas, so `design/estate-redesign/` now holds a copy of this app's page on it and the build behind it: the directions, the judges' and the controller's rulings, the critique, the token hand-off, the board's notes, the owner's decisions, the proposed screens (as HTML with renders, or as the board's own artboard sources), and today's shots from before the redesign. It is the design record of brief 19, which built it; its README says what each file is. Prettier and the Docker build skip the folder.

## [2026-11-24] todo | Brief 21 from the infra review of 2026-11-24

Filed from the estate's infra review. The image's `deps` stage installs only the server's closure instead of
every workspace (about 64 MB less build cache per cold build on the box), and every base is pinned to
`node:24.22.1-alpine`. The image that runs doesn't change. Ships with `node cli.ts lantern server`.

## [2026-11-24] brief | 21 The image's build stage installs only the server, on a pinned base

Built. `deps` runs `npm ci -w @lantern/server --include-workspace-root` (350 → 288 MB of `node_modules`; the
`deps` stage image 946 → 892 MB), and every stage is on `node:24.22.1-alpine`. The final image is 209 MB (207
before) and turned healthy on scratch data. Ready for deploy: `node cli.ts lantern server`. See
[briefs/done/21-the-images-build-stage-installs-only-the-server.md](briefs/done/21-the-images-build-stage-installs-only-the-server.md).

## [2026-11-25] todo | Brief 22: the colour mode is kept under Lantern's own key

Filed from the owner's report that the colour-mode picker acts across apps. Lantern and six other apps on the shared
domain keep the choice under the bare `theme` key; it moves to `lantern.theme`, carrying the old value over once.
Ships with `node cli.ts lantern deploy`.

## [2026-11-26] brief | 22 The colour mode is kept under Lantern's own key

Built. The boot script and `web/src/theme.ts` keep the mode under `lantern.theme`. When it holds nothing valid, both
read the bare `theme` once (`LEGACY_THEME_KEY` in the store), use a valid value and write it to `lantern.theme`; the
bare key is never written or deleted. Store tests cover carry-over, the own key winning, the bare key staying
untouched and unknown values reading as light; the e2e specs seed the new key. The board was not updated because
brief-board was not available in this session. Ships with `node cli.ts lantern deploy`. See
[briefs/done/22-the-colour-mode-is-kept-under-its-own-key.md](briefs/done/22-the-colour-mode-is-kept-under-its-own-key.md).

## [2026-11-29] brief | 23 The page sits on gray, not beige

Filed from the owner's ask of 2026-11-29: the neutral tokens move to the estate's cool grays; text and accent stay.

Built the same day (8b5ddcd). The page, surface, sunk fill and hairline take the estate's grays. The control
tokens, outline and poster shadow became grays at their old WCAG luminance, so no pairing lost contrast. The
page to surface gap is 5.2 (light) and 5.6 (dark) OKLCH points. `docs/design.md` and
[decisions](wiki/decisions.md) record the override of the warm Lamplight ground. Shots are in
`verify/2026-11-29-gray-not-beige/`. Ships with `node cli.ts lantern deploy`. See
[briefs/done/23-the-page-sits-on-gray-not-beige.md](briefs/done/23-the-page-sits-on-gray-not-beige.md).

## [2026-12-01] brief | Brief 24: Find the AI tells in Lantern's UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/24-find-the-ai-tells-in-the-ui-text.md](briefs/done/24-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] brief | Brief 24 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/24-find-the-ai-tells-in-the-ui-text.md](briefs/done/24-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] brief | Brief 24 done: the AI tells in the UI text and look

Researched (b33c356). The words and the look are nearly clean: 6 Change, 3 Owner and 17 Keep for the words, and the detector's 0 hits
on 56 files with 13 judged findings (0 Change, 1 Owner) for the look. The page is [wiki/ai-tells.md](wiki/ai-tells.md); the
Change rows wait in [todos/unslop-the-ui.md](todos/unslop-the-ui.md) for the owner's go. See
[briefs/done/24-find-the-ai-tells-in-the-ui-text.md](briefs/done/24-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-02] todo | Briefs 25-29: the owner's asks of 2026-12-02

Five briefs: 25 the four rating buttons coloured red to green (overrides Lamplight's blue-grey meh); 26 posters of rated
titles kept as small local files (200 and 400 px JPEG from Amazon's modifiers, 150 MB cap) and a `thumb` size for every
list; 27 the title card with the rating first and quiet Want to watch and Not interested; 28 Suggestions routes (`/`,
`/films`, `/series`) with the narrative and the tabs gone; 29 Suggestions as a poster grid with a toggle to a swipe deck.
`wiki/decisions.md` passed the 200-line limit, so its entries from 2026-11-11 on moved to `wiki/decisions-later.md`.
The Suggestions paragraph is promoted out of the unslop todo. See [briefs/todo/](briefs/todo/).

## [2026-12-02] done | Brief 25: the four rating buttons run from red to green

Awful red, meh orange, good lime and amazing green, shown as a tint at rest and solid when chosen, from one
`ratingStepClass` and eight tokens; contrast computed for both modes and written in the outcome. Overrides Lamplight's
blue-grey meh ([wiki/decisions-later.md](wiki/decisions-later.md)). Shots in `verify/2026-12-02-rating-colours/`.
Ready for deploy. See [briefs/done/25-rating-buttons-run-from-red-to-green.md](briefs/done/25-rating-buttons-run-from-red-to-green.md).

## [2026-12-02] done | Brief 26: posters of rated titles are kept as small local files

A rated title's poster is fetched once from Amazon at 200 px (`QL60_SX200_`, 12,451 B measured) and 400 px
(`QL50_SX400_`, 32,567 B), stored in `posters/` beside the database under a 150 MB cap, and read from there after;
clearing the last rating deletes both files. The brief's QL70/QL75 measured 14,834 and 49,348 B, over its 40 KB
line, so the quality is lower; about 45 KB a rated title. Rows ask for `thumb`, Rate cards for `normal`, a rated
title's page gets the stored 400 px copy. No OMDb call added. Ready for deploy (`node cli.ts lantern all`). See
[briefs/done/26-posters-of-seen-titles-are-kept-small.md](briefs/done/26-posters-of-seen-titles-are-kept-small.md).

## [2026-12-02] done | Brief 27: the title card puts the rating first

The rating bar gets the caption "Seen it? Rate it." and Want to watch and Not interested become ghost buttons (40 px, 36 px
from 900 px) on one line under it, on the rows and the title page; the `fill` prop went. The phone row went from 248 to
264 px, so the brief's "40 px shorter" is not met and the question is on the ticket. Shots in
`verify/2026-12-02-title-card/`. Ready for deploy (`node cli.ts lantern deploy`). See
[briefs/done/27-the-title-card-puts-the-rating-first.md](briefs/done/27-the-title-card-puts-the-rating-first.md).

## [2026-12-02] done | Brief 27 follow-up: icons beside the bar

On the owner's answer, Want to watch and Not interested became two icon buttons on the caption line (`aria-label` and
`title`, 40 px on a phone). A phone row is 224 px (248 originally, 264 before this). The controller accepted 224 px
against the brief's 208. Shots retaken in `verify/2026-12-02-title-card/`. See
[briefs/done/27-the-title-card-puts-the-rating-first.md](briefs/done/27-the-title-card-puts-the-rating-first.md).

## [2026-12-02] done | Brief 28: Suggestions routes for films and series, no narrative

The Suggestions paragraph and the All/Films/Series tabs are gone; `/` shows all kinds and `/films` and `/series` are pages
of their own, reached from a quiet "All titles · Only films · Only series" line. Shots in
`verify/2026-12-02-suggestions-routes/`. See
[briefs/done/28-suggestions-has-routes-for-films-and-series-and-no-narrative.md](briefs/done/28-suggestions-has-routes-for-films-and-series-and-no-narrative.md).

## [2026-12-02] done | Brief 29: Suggestions as a poster grid, with a switch to a swipe deck

`/`, `/films` and `/series` open as a grid of poster tiles, 2 to 5 columns in a page up to 1120 px. Each tile has a
four-step icon strip and two corner buttons, and a saved choice takes the tile out. A Grid / Deck switch, kept under
`lantern.suggestions.view`, turns the list into a swipe deck built on the Rate page's `SwipeCard`, with a new
`useDeck` hook and `CardFace` moved to its own file. The Rate page's shots are byte-identical. The switch is a
`RadioGroup` (the base-ui skill's rule 16) where the brief said `aria-pressed` buttons. Shots in
`verify/2026-12-02-suggestions-grid/`. Ready for deploy (`node cli.ts lantern deploy`). See
[briefs/done/29-suggestions-as-a-poster-grid-with-a-swipe-deck-toggle.md](briefs/done/29-suggestions-as-a-poster-grid-with-a-swipe-deck-toggle.md).

## [2026-12-05] done | Brief 30: the theme store comes from the vendored theme library

`web/vendor/theme/` holds theme 1.0.0; `web/src/theme-options.ts` writes the options and the two theme-color colours
once, `theme.ts` is the library's store and the boot script comes from its Vite plugin, after the theme-color meta, in
place of the inline copy in `index.html`. Same key, same switch, light on a first visit, the bar colour following the
theme. `web/e2e/theme.spec.ts` fails on `main` with or without this change: it still expects the beige page from
before brief 23, filed as [a todo](todos/the-theme-spec-reads-beige.md); a copy with today's colours passed. The copy
is wicket's, as the libraries repository was not reachable; the owner re-vendors to confirm it. Web build only. Not on
brief-board: it was not reachable from this session. See
[briefs/done/30-the-theme-store-comes-from-the-vendored-theme-library.md](briefs/done/30-the-theme-store-comes-from-the-vendored-theme-library.md).

## [2026-12-05] done | The theme spec reads the gray page; the Vite config imports with .ts

On the owner's go, two follow-ups from brief 30 in `686401c`. `web/e2e/theme.spec.ts` expected the beige page from before
brief 23; its four colour literals now read the gray one and both tests pass against `npm run dev` with a seeded
scratch account ([the todo](todos/the-theme-spec-reads-beige.md), done). `web/vite.config.ts` imports
`./src/theme-options.ts` with its extension (`allowImportingTsExtensions` in `web/tsconfig.json`), so Vite 8 no longer
warns, on every config load, that its native config loader would need one. `npm run check` exit 0. Pushed to `main`
on the owner's call.

## [2026-12-05] done | Brief 31: Unslop Lantern's UI text

The owner approved the unslop pass on 2026-12-05, each owner call at its recommendation (all four kept). A running series reads "2019 to now", a missing score "none", the Rate card's count "(704K votes)" (in `CardFace.tsx` since brief 29), the undo error "Couldn’t undo. Try again.", the list "Lantern’s list", and the search hint names the thousand-vote floor. `docs/design.md`'s copy note follows. Web build only. See [briefs/done/31-unslop-the-ui.md](briefs/done/31-unslop-the-ui.md).

## [2026-12-11] done | Brief 32: dependency install scripts run only when approved

c0e9690. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: denied `better-sqlite3`, `esbuild`. See [the brief](briefs/done/32-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-12] todo | Brief 33 filed: security updates: Node 24.24.0, SQLite and the static files plugin

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. Lantern's image runs a Node two security releases old, and `npm audit` reports 11 findings. [Brief 33](briefs/done/33-security-updates-node-24-24-0-sqlite-and-the-static-files-plugin.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Brief 34 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Brief 34](briefs/done/34-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md) has the files and the versions; it comes after Brief 33. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. In a trial run in a container, 32 web tests failed over Node's own `localStorage`; the brief has the cure. No code or version changed here.

## [2026-12-14] done | Brief 33: security updates

87d5140, f03633f, 633d412. house-style 1.9.0, `@fastify/static` 10.1.10, `better-sqlite3` 13.2.0, image on Node 24.24.0; `npm audit` 0, 326 tests pass. See [the brief](briefs/done/33-security-updates-node-24-24-0-sqlite-and-the-static-files-plugin.md).

## [2026-12-14] done | Brief 34: Node 26.15.0 and npm 11.21.3

cff2e04, 64096eb. `.nvmrc`, `engines`, `@types/node` 26.6.12 and the image on Node 26.15.0; Node's own `localStorage` switched off in the Vitest config. 326 tests pass, as before. See [the brief](briefs/done/34-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md).

## [2026-12-21] done | Brief 35: the sign-in words, the sign-in form and the origin check come from Ward 1.3.0

a69e6a1. ward-auth 1.3.0 vendored; `messages.ts` on `authMessages`, the login page on `useSignInForm`, the origin check on Ward's `sameOrigin`. One test sentence changed. `npm run check` and `npm run build` exit 0. See [the brief](briefs/done/35-the-sign-in-words-the-sign-in-form-and-the-origin-check-come-from-ward-1-3-0.md).

## [2026-12-21] done | Brief 36: house-style 1.10.0, the vendored check and fast check

cd61f25. house-style synced to 1.10.0; `check` and `check:fast` use the vendored scripts, the repo's own copies are gone. `npm run check` exits 0. See [the brief](briefs/done/36-house-style-1-10-0-the-vendored-check-and-fast-check.md).

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. `npm run check` and the build pass.

## [2026-12-22] todo | Briefs 37 to 40 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Brief 37](briefs/done/37-undo-on-the-ratings-page-brings-back-the-last-rating.md), Undo on the Ratings page brings
  back the last rating: Undo restored an older rating.
- [Brief 38](briefs/done/38-a-title-page-shows-the-rating-you-gave.md), A title page shows the rating you gave:
  opening a rated title showed no verdict.
- [Brief 39](briefs/done/39-the-rate-page-uses-the-shared-deck.md), The Rate page uses the shared deck: about 120
  lines of the swipe deck exist twice.
- [Brief 40](briefs/done/40-the-search-tab-clears-the-search.md), The Search tab clears the search: the tab jumped
  back to the old words, and a failed "Show more" was silent.

## [2026-12-22] maintenance | The guard reads the matched route

`guardedPath` in `server/src/plugins/auth/index.ts` answers with the route the server matched when that route is under `/v1` or `/auth`, and with the request's own path otherwise. The session guard, the origin check on writes and the 401 in the API's shape all ask it. 330 tests, up from 326. Owner step: `node cli.ts lantern all` from vps-deploy; `all` because the page of 2026-12-21 waits for a deploy too.

## [2026-12-22] todo | Briefs 41 to 48 filed: a deeper improvements sweep

An agent read this repo and ran it on made-up data, and each finding was checked again in the code before it became a
brief. Nothing was built.

- [Brief 41](briefs/done/41-suggestions-dont-run-dry-after-thirty.md), Suggestions don't run dry after thirty:
  Suggestions keep coming after thirty skips or thirty verdicts.
- [Brief 42](briefs/done/42-undo-takes-back-the-card-it-names.md), Undo takes back the card it names: a failed Undo
  can be tried again, and Undo no longer loses to a slow save.
- [Brief 43](briefs/done/43-search-finds-a-title-the-way-people-type-it.md), Search finds a title the way people type
  it: "spiderman", "schindlers list" and "dune 2021" now find their films.
- [Brief 44](briefs/done/44-back-returns-to-your-place-in-the-list.md), Back returns to your place in the list: Back
  from a title opens the list where you left it.
- [Brief 45](briefs/done/45-the-counts-on-ratings-follow-a-change.md), The counts on Ratings follow a change: the
  numbers on the Ratings tabs change with the ratings, and the page asks for its list once.
- [Brief 46](briefs/done/46-an-import-keeps-the-titles-you-gave-a-verdict.md), An import keeps the titles you gave a
  verdict: a rated title that falls under the vote limit keeps its page and still counts for suggestions.
- [Brief 47](briefs/done/47-the-log-says-what-went-wrong.md), The log says what went wrong: an unexpected fault is
  logged with its message and its stack.
- [Brief 48](briefs/done/48-on-a-short-screen-the-card-scrolls-under-a-finger.md), On a short screen the card scrolls
  under a finger: on short phones, dragging the card up scrolls to the rest of the plot and no longer skips it for
  good.

Brief 38 was corrected the same day: a title outside the list can have a verdict, and the page asks for it. Brief 48
changes a gesture the owner's swipe decision names, so it waits in `blocked/` for the owner's yes.

## [2026-12-22] done | Brief 46: an import keeps the titles you gave a verdict

A title with a rating, not interested or want to watch from any account stays in the pool, with the new numbers, or with its old row when IMDb no longer has it. Server only deploy.

## [2026-12-22] done | Brief 47: the log says what went wrong

An unexpected fault is logged whole, with the method and the path but not the query. The reply to the browser is unchanged. Server only deploy.

## [2026-12-22] done | Brief 37: Undo on the Ratings page brings back the last rating

Rate from good to amazing, take the title off the list, press Undo: it comes back as amazing. Web only deploy.

## [2026-12-22] maintenance | The import and the pages agree about titles that were kept

From a review of brief 46. A ratings line with no readable vote count is skipped for every title, so a title with a
verdict keeps its old row and the import goes on. The Search and Account pages no longer say every title has a thousand
votes. [wiki/status.md](wiki/status.md) reads as a deployed app again, and a
[todo](todos/the-request-line-logs-the-search-text.md) holds the search text in the request log.

## [2026-12-22] done | Brief 40: the Search tab clears the search

A tap on the Search tab opens an empty search, and Back brings the words back. A failed "Show more" says so. Web only deploy.

## [2026-12-22] done | Brief 38: a title page shows the rating you gave

The verdict picker waits for the verdict, and a title that left the list shows its stored one. Web only deploy.

## [2026-12-22] maintenance | Three loose ends from briefs 38, 40 and 46

- A title that is out of the list and has no OMDb record shows its verdict under "Not in Lantern’s list".
- The import names a line whose rating can't be read, skips it and goes on. More than 100 such lines stop it, with the
  old pool whole, since then the file itself has changed.
- Changing the kind or the tab of a list while "Show more" is loading drops that request, so the button works at once
  and the late titles don't land in the new list.

## [2026-12-22] done | Brief 39: the Rate page uses the shared deck

One hook for both decks (`useDeck.ts`) and one for OMDb's details (`useRecords.ts`). Nothing changes on screen. Web only deploy.

## [2026-12-22] done | Brief 42: Undo takes back the card it names

A failed Undo can be tried again on the same card, Undo waits for a slow save, and a card whose save is on its way isn't dealt again. Web only deploy.

## [2026-12-22] maintenance | A skip after a failed Undo, Show more, and the import's vote counts

- A skip takes the title's state away, in one transaction. Before, a rating whose Undo had failed stayed on the server
  beside the skip. This changes a rule of brief 04 ("a skip never touches a state"): the last thing said about a card
  holds.
- "Show more" waits for the new list after a change of kind or tab. Before, it could ask for the new list with the old
  list's cursor.
- The import names a line whose vote count can't be read, and stops with the old pool whole after more than 100 lines it
  can't read, ratings and vote counts together. Before, a file without readable counts emptied the pool.
- [wiki/status.md](wiki/status.md) no longer lists the `@fastify/static` update as due: 10.1.10 is in since 2026-12-14.

## [2026-12-22] done | Brief 41: suggestions don't run dry after thirty

The deck and the grid both go on with the next thirty titles, and "Nothing left to suggest" shows only when the server has none. `GET /v1/suggestions` takes `exclude`. Server and web deploy, together.

## [2026-12-22] done | Brief 43: search finds a title the way people type it

A typed word also matches the title with its spaces taken out, and a last word that is a year also matches the first year. What was found before keeps its order. Server only deploy.

## [2026-12-22] maintenance | A skip leaves the title's state alone again

This takes back the first change of the entry "A skip after a failed Undo" above. A tab that had been open for two days
could skip a card that was rated on the phone in the meantime, and that deleted the rating. Now the page whose own Undo
failed remembers it, and sends the delete again before the card's next action, on `/rate` and in Suggestions. Server and web
deploy.

## [2026-12-22] done | Brief 44: Back returns to your place in the list

Ratings, Watchlist, Search and Suggestions open at the tab, kind, rows and scroll position they were left at, kept in the
history entry. A tap on a tab of the navigation starts fresh. Web only deploy.

## [2026-12-22] done | Brief 45: the counts on Ratings follow a change

The numbers on the tabs come with the list's own answer and move with each saved change and with Undo. The page asks for the
list once. Web only deploy.

## [2026-12-23] todo | Briefs 48 to 51, from the owner's answers

The owner said yes to 48, so it left `blocked/`: on a short screen the card scrolls under a finger and Skip is the button
([48](briefs/done/48-on-a-short-screen-the-card-scrolls-under-a-finger.md)). New are Undo in the Suggestions grid
([49](briefs/done/49-undo-in-the-suggestions-grid.md)), a file with every rating on the Account page
([50](briefs/done/50-download-your-ratings.md)) and a search that also knows the original names
([51](briefs/done/51-search-finds-a-title-by-its-original-name.md)).

## [2026-12-23] done | Brief 49: Undo in the Suggestions grid

A verdict given in the grid shows the line the Ratings page has, and Undo brings the tile back. Web only deploy.

## [2026-12-23] done | Brief 48: on a short screen the card scrolls under a finger

On a screen up to 45em high a drag up scrolls the page and no longer skips the title; the decision on the swipes has a
dated note. Web only deploy.

## [2026-12-23] done | Brief 50: download your ratings on the Account page

A button on the Account page saves one JSON file with every title the account gave a verdict, and its date. Server and web
deploy.

## [2026-12-23] done | Brief 51: search finds a title by its original name too

Search also looks in the name a title has in its own language, which nothing shows. Server deploy, then one title import.

## [2026-12-24] todo | Brief 52 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Brief 52](briefs/done/52-the-log-keeps-no-search-text.md), The log keeps no search text: a request is logged with
  its path and without its query, so typed words stay out of the log.

## [2026-12-25] done | Brief 52: the log keeps no search text

Every request is logged with its path and without its query, and so is a reply that fails its schema. Lines logged
before stay as they are. Server deploy.

## [2026-12-25] maintenance | ward-auth 1.4.0

`server/vendor/ward/` and `web/vendor/ward/` hold ward-auth 1.4.0, byte for byte the libraries repository's copy. No
code of Lantern changed. The guard keeps its own `guardedPath`, which answers 401 for an unknown API path also when the
page is served at `/` ([sign-in.md](wiki/sign-in.md)). A session answer that isn't JSON, such as a proxy's own page,
shows "Lantern can't be reached" with Try again. It deploys with the next change.

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
