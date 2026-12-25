---
summary: Where Lantern stands, per area, as of 2026-12-22. The first version is built (briefs 01-14), on OMDb plus IMDb's files after the owner dropped TMDB the same day; live. Each area as built, the Lamplight redesign (2026-11-13), the house-style harness (2026-11-11), the checks, the open briefs, the todos, and the owner's next steps (push, deploy, the monthly title import).
updated: 2026-12-25
---

# Status

_2026-11-04_. **The first version is built**: briefs 01 to 14, all on 2026-11-04. The owner
settled it in a grill ([decisions.md](decisions.md)), then dropped TMDB the same day for OMDb
plus IMDb's non-commercial files ("Revisited"), and briefs 07 to 14 were rewritten and built on
that ([overview.md](overview.md)). **It is live.** 104 tests; typecheck and lint clean. The owner pushes.

## By area

- **Skeleton** (2026-11-04). Workspaces, settings, the SQLite file with migrations, `GET
  /v1/health`, the page's frame with five placeholder sections at `/lantern/`, dev on 5180 and
  8810 ([architecture.md](architecture.md)).
- **Sign-in** (2026-11-04). ward-auth 1.4.0 vendored (2026-11-19: Link Ward asks for the password; 2026-12-21: shared sign-in words, form hook and origin check; 1.4.0 since 2026-12-25); local accounts from the seed, Sign in
  with Ward when the five `WARD_OIDC_*` are set, no sign-up; every `/v1` route but health needs
  a session, and writes refuse other sites ([sign-in.md](sign-in.md)). Ward not yet walked
  locally: Lantern's `.env` had no `WARD_OIDC_*` lines on 2026-11-04.
- **States** (2026-11-04). Ratings, not interested, want to watch and skipped cards, per user,
  with no TMDB facts in them; set, clear, list and count over `/v1`
  ([data-model.md](data-model.md)). No page uses them yet.
- **OMDb** (2026-11-04). TMDB taken out; titles are IMDb ids. The OMDb client reads a title's
  whole record and keeps it once found; posters come through `/v1/posters/:id` from kept
  records only ([source-calls.md](source-calls.md)). Since 2026-12-02 a rated title's poster is
  stored once at 200 and 400 px in `posters/` beside the database (about 45 KB a title, 150 MB cap),
  and lists ask for the 200 px size. Checked against real answers: 3 calls on
  2026-11-04. The title page shows the poster, plot, people and the three scores.
- **Container and owner setup** (2026-11-04). `infrastructure/` holds the API's Dockerfile and
  a compose file (`lantern-api` on loopback 8810); `docs/owner-setup.md` is the vps-deploy
  stack's brief. The compose file parses; the image was not built on the shared machine.
- **Download** (2026-12-23). The Account page saves every verdict with its date as one JSON file
  (`GET /v1/lists/export`).
- **Watchlist and ratings pages** (2026-11-04). `GET /v1/lists/:list`; the watchlist, and the
  ratings by step with not interested as a tab, counts on each; change in place, a title that
  leaves the list can be undone. Since 2026-12-22 Back opens a list where it was left, and
  the counts on the tabs follow each change ([web-app.md](web-app.md)).
- **Suggestions** (2026-11-04). The home page: the pool ranked by a taste profile of genres,
  directors and writers, each with "Because you liked X"; about 40 ms on the real pool
  ([suggestions.md](suggestions.md)). Since 2026-12-02 `/`, `/films` and `/series`, shown as a poster grid or,
  by a switch kept on the device, a swipe deck like the Rate page's ([web-app.md](web-app.md)). Since
  2026-12-22 both go on after the first thirty titles. Since 2026-12-23 the grid has Undo for its last verdict.
- **Rating cards** (2026-11-04). `GET /v1/cards` deals the pool's most-voted titles without a
  state or a skip; the cards page asks OMDb for the card on screen and the next one only. Swipe
  right want to watch, left not interested, up skip; ratings are taps; Undo and keys (1-4,
  arrows, Z) ([decisions.md](decisions.md)). Since 2026-12-23, on a short screen, a drag up scrolls instead of skipping.
- **Search and the title page** (2026-11-04). `GET /v1/search` over the pool (exact title first,
  then prefix, then the rest, most-voted first; accents and case ignored; since 2026-12-22 also without the
  title's spaces and by year, and since 2026-12-23 by the original name after the next import, [titles.md](titles.md)), `GET /v1/titles/:id`;
  the search page, the state picker (four ratings, want to watch, not interested; tap again to
  clear) and a title page from the pool's facts. No outside call. Since 2026-12-25 the server's log has each
  request's path without its query, so what was typed stays out of it.
- **Title pool** (2026-11-04). `npm run titles:import -w @lantern/server` (in the container:
  `node server/dist/features/pool/cli.js`) streams IMDb's files into `titles`; 65,732 titles at 1,000
  votes on 2026-11-04 ([titles.md](titles.md)). Since 2026-12-22 an import keeps every title with a state. IMDb's credit line in the footer and on the
  account page.
- **Base UI** (2026-11-11). The kind filter, the state picker and the ratings tabs are Base UI
  wrappers under `web/src/components/ui/`; `/rate` keeps its keys ([web-app.md](web-app.md)).
- **The look** (2026-11-13). The "Lamplight" redesign, approved on the estate board and built as brief 19:
  Tailwind 4.3.5 in one stylesheet on the small-tools family's token names with Lantern's values, a warm paper
  ground (gray since 2026-11-29), an amber lamp, the four steps coloured red, orange, lime and green (since 2026-12-02), the rating first on a title card with two small icon buttons beside the caption (2026-12-02), Hanken Grotesk and Bricolage Grotesque in six sizes, suggestions
  as a poster grid with a deck view (2026-12-02; the comps drew one ranked column of horizontal cards), the rating bar of four level meters, and the Light / Dark / System
  switch on the account page ([docs/design.md](../../docs/design.md), [web-app.md](web-app.md)). Contrast
  is tested over the tokens and Playwright specs cover the focus ring, reduced motion, 390 px overflow, the
  theme switch and the swipe card. Live. The mode is kept under `lantern.theme`, carrying a bare
  `theme` over once (2026-11-26).
- **Research** (2026-10-28 to 2026-11-04, done). taste.io and the stack in
  [research.md](research.md); TMDB and OMDb, their endpoints and terms, in
  [sources.md](sources.md). No real call made yet.

## Quality harness

- **Server structure** (2026-11-11). `server.ts` listens, `app.ts` builds, `config.ts` alone reads the environment, `plugins/` and `features/<name>/` hold the rest, every route declares its zod schemas through the type provider, and tests build the app with `buildTestApp` ([architecture.md](architecture.md)). The container now starts `node server/dist/server.js`; the import and source-check CLIs sit in their features. Live.
- **House style** (2026-11-11). Prettier at 120, the house ESLint config, `npm run check` and
  `check:fast`, the root `CLAUDE.md` and `.claude/rules/` ([decisions.md](decisions.md)). 104 tests.
  `check-base-ui` runs strict since brief 17 (0 findings) with ESLint's `better-tailwindcss` rules on;
  `check-structure` runs strict since brief 18 (0 findings, two exceptions in `scripts/conventions.json`), with dependency-cruiser in `check:conventions`. 161 tests since brief 18, 277 since brief 19 (it adds a contrast test of about 120 cases).

## Open briefs

None.

## Todos

- Unslop the UI text and look: researched 2026-12-01 ([ai-tells](ai-tells.md)); the six Change rows built 2026-12-05 as [brief 31](../briefs/done/31-unslop-the-ui.md), all four owner calls kept; web-only deploy.

## Next (owner)

Lantern is deployed. What is left:

1. Push, then `node cli.ts lantern all` from the vps-deploy checkout: briefs 37 to 51 are built and not
   yet deployed (43, 46 and 47 are the server, 41 and the repair of the skip both, the others the web page).
2. Import the titles once after that deploy, so search learns the original names (brief 51).
3. About monthly, import the titles again in the container (`node server/dist/features/pool/cli.js`,
   `docs/owner-setup.md`).
4. Choose a licence for the public repo, if any (none is set).
