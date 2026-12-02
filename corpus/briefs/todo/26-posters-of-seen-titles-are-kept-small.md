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
