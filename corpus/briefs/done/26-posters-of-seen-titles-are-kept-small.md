# Brief 26: Posters of seen titles are kept as small local files

**Depends on:** nothing.

**Builder:** Opus (server route, a file store, a size cap, the web's size choice).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task the poster of every title the user has rated is stored on the server once, at two small sizes, and every
poster on the site is asked for at the size the screen needs.

## Context

On 2026-12-02 the owner said: "For lantern we should have the images stored for the movies or series we've seen. They
should be small, compacted and fast to load."

How posters work today ([source-calls.md](../../wiki/source-calls.md), "The poster proxy"):

- OMDb's record for a title carries a poster URL on `m.media-amazon.com`; the server keeps it in `omdb_records`
  (`poster_url`, `poster` flag) and the page only learns whether there is one.
- `GET /v1/posters/:id?size=normal|large` ([routes.ts](../../../server/src/features/sources/routes.ts),
  [posters.ts](../../../server/src/features/sources/posters.ts)) fetches the image from Amazon **on every request** and passes it
  on with `Cache-Control: private, max-age=2592000, immutable`. "Nothing is stored on the server." It never asks OMDb.
- `normal` is OMDb's own image, 380 px wide (`._V1_QL75_UX380_CR0,0,380,562_.jpg`); `large` swaps the modifiers for `SX760`.
- The web asks `normal` everywhere except the title page ([Poster.tsx](../../../web/src/Poster.tsx)), so a 72 px list poster
  downloads a 380 px image, and a first visit to a list makes the server fetch each poster from Amazon one after another.
- Wiki rules that apply: no background work ("the server does work only while answering a request",
  [decisions.md](../../wiki/decisions.md)); OMDb is asked once per title and never by the poster route; OMDb's and
  IMDb's data are for personal, non-commercial use with the credit line the page already shows
  ([sources.md](../../wiki/sources.md) "Terms"). Keeping a copy of a poster for one household's own list stays inside that.
- A state is `awful`, `meh`, `good` or `amazing` (rated, "seen") or `not_interested` or `want_to_watch`
  (`shared/src/states.ts`). `title_states` is per user.

## Decisions

All settled. None of them is open.

- **What is stored: titles with a rating, for anyone.** A title is "seen" when at least one account has rated it (one of
  the four steps). Not interested, want to watch and unrated titles are never stored. Reason: the owner's words ("the
  movies or series we've seen"); a poster of a title not yet seen is cheap to show from Amazon and may never be wanted.
- **When it is stored: on the first poster request, not in the background.** `GET /v1/posters/:id` checks the file store
  first; if the title is rated and the file is missing, it fetches the image once from the URL already in
  `omdb_records` (the same host check and size limits as today), writes both sizes, and answers. Everything happens
  inside the request, so "no background work" holds. Titles rated before this change fill in as they are looked at. No
  OMDb call is added (the poster route still reads the kept record only), and no call goes to anywhere but
  `m.media-amazon.com`.
- **Two sizes, asked from Amazon's own image modifiers, no new library.** `thumb` = `._V1_QL70_SX200_.jpg` (200 px wide,
  for rows, tiles and lists) and `normal` = `._V1_QL75_SX400_.jpg` (400 px wide, the title page and the Rate and deck
  cards). Step 1 checks on one real poster that Amazon answers both modifiers with a JPEG of that width (the `SX760` form
  was checked on 2026-11-04). Reason for not using sharp: images are already compressed JPEG at the right pixel size, the
  Alpine image has no image library and adding libvips costs about 25 MB of image and build time for a few KB per poster.
  If Amazon refuses either modifier, the fallback is sharp resizing the 380 px original into WebP (declare `sharp` in
  `server/package.json`, musl prebuild), with the same sizes and budget; say which was used in the outcome.
- **`large` (760 px) is not stored.** On the title page a seen title is shown from the stored 400 px copy (the poster
  is drawn at most about 260 CSS px wide, so 400 px is sharp enough on a 1.5x screen); an unseen title still gets `large`
  from Amazon as today. Reason: a third size would triple the budget for the one page that shows a poster big.
- **The route's sizes become `thumb`, `normal`, `large`** in `POSTER_SIZES` (`shared/src/titles.ts`). For an unseen
  title `thumb` and `normal` are fetched from Amazon on each request with the new modifiers, nothing stored. The web
  passes `size="thumb"` to every poster under 130 CSS px wide (`TitleRow`, grid tiles) and `normal` otherwise.
- **Where: files, not the database.** `<dir of the database>/posters/<imdbId>.thumb.jpg` and `<imdbId>.normal.jpg`. Reason:
  they can all be fetched again, so they stay out of `lantern.sqlite` (the owner's ratings) and its backups. The folder
  lives in the stack's data directory that is already kept across deploys.
- **When it is removed:** after a state change, if no account has the title rated any more (the user cleared it or moved
  it to want to watch or not interested), delete both files in the same request. Files for titles no longer in
  `omdb_records` are ignored.
- **Cache headers:** a stored poster answers `Cache-Control: private, max-age=31536000, immutable` with an ETag from the
  file's mtime and size; a fetched-through unseen one keeps today's `max-age=2592000, immutable`.
- **Failure:** if the fetch or the write fails, the request answers the poster it did fetch (or the error it has today)
  and nothing is stored; the next request tries again. A write is to a temporary name then a rename, so no half file
  is ever served.
- **Disk budget (the VPS gets no extra storage).** A 200 px JPEG at QL70 is about 8 KB; a 400 px at QL75 about 24 KB: 32 KB a
  rated title. The title pool is 65,732 titles at 1,000 votes
  ([status.md](../../wiki/status.md)); one household rating 3,000 of them is the upper end of use. 3,000 × 32 KB = 96 MB;
  500 rated titles (a likelier figure) is 16 MB. **Cap: 150 MB for the folder.** Before writing a new pair, if the folder
  is over the cap, skip storing (serve fetched-through, log once) and never delete a rated title's file to make room.
  Step 1 writes the measured sizes for three real posters beside these estimates.
- **No new dependency in the default path, no OMDb calls, no Google anything.**

## Files you OWN

- `shared/src/titles.ts` (`POSTER_SIZES`) and its test, [posters.ts](../../../server/src/features/sources/posters.ts),
  [routes.ts](../../../server/src/features/sources/routes.ts) (the poster route), a new `server/src/features/sources/poster-store.ts`
  and its test, [store.ts](../../../server/src/features/states/store.ts) or the states route only to call the removal hook
  and to answer "is this title rated by anyone", [Poster.tsx](../../../web/src/Poster.tsx), [TitleRow.tsx](../../../web/src/TitleRow.tsx),
  [TitlePage.tsx](../../../web/src/TitlePage.tsx) (size prop only)
- `corpus/wiki/source-calls.md` (the poster section, "Nothing is stored" no longer true), `corpus/wiki/architecture.md`,
  `corpus/wiki/data-model.md` (the folder), the outcome, `log.md`

## Files you must NOT touch

- The OMDb client and cache, the pool import, the migrations.

## Steps

1. Check on one real poster (a small `curl` of the poster URL with the two modifiers, saved outside the repo) that Amazon
   answers `SX200` and `SX400` with JPEGs of those widths; write the three measured sizes in the outcome. If not, use the fallback.
2. Add the file store (`get`, `put` through a temp file and rename, `remove`, `usedBytes`) with a test over a temp folder:
   write, read, remove, cap reached means no write, a half-written file is never read.
3. Change the poster route: stored copy first; rated and missing means fetch, store, serve; unseen means fetch only. Test
   with the fake fetch that a rated title is fetched once over two requests and an unseen one is not stored.
4. Hook the removal into the state change that ends a title's last rating. Test it.
5. Add `thumb` to the shared sizes and make `Poster` take it; set the sizes at the call sites.
6. Walk once on the dev server with a fake or real key: rate a title, open its row twice, check the folder has two files.

## Acceptance

- [ ] A rated title's poster is fetched from Amazon once across repeated requests and answered from
  `<data>/posters/` afterwards; `ls` shows the two files.
- [ ] An unrated, want-to-watch or not-interested title never gets a file.
- [ ] Clearing the last rating removes both files.
- [ ] A row poster request is under 15 KB; the title page's is under 40 KB, for a rated title.
- [ ] The cap test passes; the estimates and the measured sizes are in the outcome.
- [ ] No OMDb call is added and no host except `m.media-amazon.com` is contacted (the fake fetch asserts the host).
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts lantern all` from the vps-deploy checkout (the server changes).
- After the deploy, open Ratings once; the data folder's `posters/` then holds about 32 KB per rated title.

## Owner decisions

- Asked 2026-12-02 (owner): keep small, fast images of the titles seen. Seen means rated (the controller's reading),
  the two sizes, the JPEG-from-Amazon route over WebP and the 150 MB cap are the controller's calls (owner may overrule).

## Outcome

Done 2026-12-02 (ee45e5e, e792a66, 5a9d56a, 4016f0a, d7491e0, 5a4bb22, 4dede73), ready for deploy
(`node cli.ts lantern all`). A rated title's poster is fetched once, at both small sizes together, written to
`<dir of the database>/posters/<imdbId>.thumb.jpg` and `.normal.jpg` through a temporary name and a rename, and read
from the folder after that (`private, max-age=31536000, immutable`, an ETag from size and mtime, 304 on a match).
Unrated, want-to-watch and not-interested titles are fetched through as before. Clearing the last rating, or moving
it to want to watch or not interested, deletes both files in the same request. Amazon's image modifiers were used,
not sharp: no new dependency.

**Sizes changed from the brief.** Step 1 on one real poster (Inception, the fixture's URL): Amazon answered both
modifiers with JPEGs of the right width, but `QL75_SX400_` was 49,348 bytes, over the 40 KB line, and `QL70_SX200_`
14,834, 1% under 15 KB. Lower quality was measured on the same poster and chosen:

| Size | Modifier | Width | Measured | Brief's estimate |
| --- | --- | --- | --- | --- |
| thumb | `QL70_SX200_` (brief) | 200x296 | 14,834 B | 8 KB |
| thumb | `QL60_SX200_` (shipped) | 200x296 | 12,451 B | |
| normal | `QL75_SX400_` (brief) | 400x593 | 49,348 B | 24 KB |
| normal | `QL60_SX400_` | 400x593 | 37,864 B | |
| normal | `QL50_SX400_` (shipped) | 400x593 | 32,567 B | |

So a rated title costs about 45 KB, not 32 KB: 500 rated titles is 22 MB, 3,000 is 135 MB, and the 150 MB cap is
reached near 3,500. The cap stays. Only one poster was measured: the series fixture's URL is dead (its original
answers 404 too), and finding others would have needed OMDb. Amazon requests made: 10 (7 images, 3 404s), including
the walk's pair.

The walk (step 6) ran the built API on a scratch database with no OMDb key and the fixture's record kept: after
rating, the first `?size=thumb` took 0.8 s (the pair), the next took under 10 ms from the folder; `ls` showed
`tt1375666.thumb.jpg` 12,451 B and `tt1375666.normal.jpg` 32,567 B; `?size=large` answered the 32,567 B copy;
clearing the rating emptied the folder. `npm run check` exits 0 (308 tests).

Deviations: the modifiers above (`server/src/features/sources/posters.ts:14`). `thumb` and `normal` fall back to
OMDb's own URL when Amazon refuses the modifier, as `large` already did (`posters.ts:95`, `fetchSized`). The title
page keeps `size="large"`; the server answers it from the stored 400 px copy for a rated title, so `TitlePage.tsx`
is unchanged. `RatePage.tsx:306` (not in the owned list) moved from `large` to `normal` as the Decisions say. Wiring
outside the owned list: `server/src/app.ts`, `server/src/server.ts`, `server/src/features/sources/index.ts`,
`server/src/features/states/store.test.ts`. A 304 answers a matching `If-None-Match`. The rated check
(`ratedByAnyone`) is the one query across accounts and answers only yes or no.
