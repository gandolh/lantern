# Brief 50: Download your ratings on the Account page

**Depends on:** none. Brief 51 also touches `corpus/wiki/data-model.md`: build one after the other.

**Builder:** Sonnet: one read-only route and one button.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day to a question of the improvements sweep. The code was read again
before filing. Line numbers are from that day.

## Context

A person can keep a copy of everything they said about their films and series.

The ratings are the one thing in Lantern that an import can't bring back, and the server keeps no copy of them
elsewhere. The pages show them fifty at a time and without the date.

## Decisions

All settled. None is open.

- **One JSON file, from a button on the Account page.** This is the owner's answer, 2026-12-23. For each title it has
  the IMDb id, the title, the year, the verdict and the date.
- **All six verdicts are in it:** the four ratings, "want to watch" and "not interested". None of them can be brought
  back. Cards skipped on Rate are not in it, because a skip is no verdict.
- **It looks like this**, with the newest first:

  ```json
  {
    "titles": [
      { "imdbId": "tt1375666", "title": "Inception", "year": 2010, "verdict": "amazing", "date": "2026-11-04T12:00:00.000Z" }
    ]
  }
  ```

  `verdict` has the words of `TITLE_STATES` in `shared/src/states.ts:5`. `year` is `null` where nobody knows it. `date`
  is when the verdict was last changed.
- **The title comes from where the lists take it:** the pool, then OMDb's kept record, then the id
  (`server/src/features/lists/routes.ts:21`, `:69`).
- **The server answers plain JSON at `GET /v1/lists/export`, and the browser makes the file.** So the route has a
  schema in `shared` like every other one, and an ended session goes to the sign-in page as it does everywhere through
  `request` (`web/src/api.ts`). Shelfmark makes its exported file in the browser the same way.
- **The file is called `lantern-ratings-2026-12-23.json`**, with the day of the download on the person's own clock.
- **The words on the page:**
  - heading: `Your ratings`
  - text: `One file with every title you rated, want to watch or aren’t interested in, with your verdict and its date.`
  - button: `Download your ratings`, disabled while the file is on its way
  - failure: `Couldn’t download your ratings.` and then the error's own message, as the section "Titles" does it
- **No way to read the file back in.** Nobody asked for it.

## Files you OWN

- `shared/src/pool.ts`: the answer's schema, beside `listResponseSchema` (`:93`)
- `server/src/features/states/store.ts`, `server/src/features/states/store.test.ts`
- `server/src/features/lists/routes.ts`, `server/src/features/lists/routes.test.ts`
- `web/src/AccountPage.tsx`, `web/src/ratingsFile.ts` (new), `web/src/RatingsFile.test.tsx` (new)
- `corpus/wiki/data-model.md`: the table of routes, after `:93`

## Files you must NOT touch

- `server/src/features/pool/`, `web/src/ListPage.tsx`, `web/src/api.ts`

## What to do

1. Add `all(userId)` to the states store. It gives every row of that user, newest first, with `updatedAt`. `selectAll`
   (`store.ts:59`) already reads them and only needs the order. `allStated` stays as it is.
2. Add the route in `lists/routes.ts`. Its path has no parameter, so it wins over `/v1/lists/:list`.
3. Server tests: all six verdicts and no skip, the order, a title that has left the pool with and without a kept record,
   more than fifty titles, no title of another account, and 401 without a session.
4. In `ratingsFile.ts` ask for the answer, make the file with two spaces of indent and start the download. Shelfmark's
   `save` in `web/src/export/exportLibrary.ts` is the model: a link with `download`, clicked, and its address let go of
   after ten seconds.
5. Put the section on the Account page after "Titles" (`AccountPage.tsx:56`), with the classes the other sections use.
6. Web tests: the file's name and content, the disabled button, and the failure with its message.
7. Add the route to the table in `data-model.md`.

## Acceptance

- A real run, in the outcome: with `npm run dev` and a test account that has one title of each verdict, press the button
  in Chrome and open the file with `jq '.titles | length'`. It says 6, and `jq -r '.titles[].verdict'` has all six.
- For an account the number in the file is the sum of the counts that `GET /v1/states/counts` answers.
- The tests `lists/routes.test.ts` and `states/store.test.ts` have today pass unchanged.
- Screenshots of the Account page at 1280x800 and 390x844, in light and in dark.
- `npm run check` exits 0. Deploy step: `node cli.ts lantern all` from the vps-deploy checkout, the owner's: the page
  needs the new route.

## Outcome (2026-12-23)

Built in the commit ending in (brief 50): `GET /v1/lists/export`, `ratingsFile.ts` and the section "Your ratings".

A real run in Chrome against a throwaway server, with one title of each verdict: the file is
`lantern-ratings-2026-12-23.json`, `jq '.titles | length'` says 6, all six verdicts are there, and the counts of
`GET /v1/states/counts` add up to 6. A title with quotes, an emoji and a line break comes out with the quotes and the
line break escaped and the emoji as it is, and `jq -r` gives the title back whole. The Account page was looked at at
1280x800 and 390x844, light and dark.

**Owner steps:** `node cli.ts lantern all` from the vps-deploy checkout.
