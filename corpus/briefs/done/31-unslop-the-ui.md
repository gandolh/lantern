# Brief 31: Unslop Lantern's UI text

**Depends on:** brief 24 (the research).
**Builder:** Sonnet. Six web files, one test line and one line of `docs/design.md`.
**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Promoted 2026-12-05 from [the todo](../../todos/unslop-the-ui.md); the research is [ai-tells.md](../../wiki/ai-tells.md).

## Decisions

All settled. None of them is open.

- **The Change rows, as the todo words them.** A running series reads `2019 to now` (and `format.test.ts` moves with
  it); a missing IMDb, Rotten Tomatoes or Metacritic score reads `none`; the card's vote count reads `(704K votes)`;
  the undo error reads `Couldn’t undo. Try again.`; "Lantern’s title list" becomes "Lantern’s list" in the list note and
  the account page's error; the search hint names the thousand-vote floor.
- **The Rate card's count moved.** The todo names `RatePage.tsx:319`; since brief 29 the card face is
  `web/src/CardFace.tsx`, so the change lands there.
- **Owner call 1, curly apostrophes: keep curly.** **2, "Look" over "Theme": keep.** **3, the server's wording: keep.**
  **4, the cards' border and soft shadow: keep.** Each is the research's recommendation.
- `docs/design.md`'s copy note said a running series keeps `2019–` and a missing score keeps its dash; it now says what
  the page shows, with the date of the change.

## Files you OWN

- `web/src/format.ts`, `web/src/format.test.ts`, `web/src/TitlePage.tsx`, `web/src/CardFace.tsx`,
  `web/src/ListPage.tsx`, `web/src/AccountPage.tsx`, `web/src/SearchPage.tsx`, `docs/design.md` (the copy note).
- Corpus: [ai-tells.md](../../wiki/ai-tells.md), [status.md](../../wiki/status.md), [log.md](../../log.md), the todo.

## Acceptance

- [ ] The strings read as above.
- [ ] `npm run check` exits 0; the browser specs pass; `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts lantern deploy` from vps-deploy (web only).

## Owner decisions

- Answered 2026-12-05 (owner): "also approved the unslop thing", with the work style "Always pick recommended". All
  four owner calls are kept, as the research recommended.

## Outcome (2026-12-05)

Built as briefed. The search hint's "a thousand IMDb votes or more" matches the import's `DEFAULT_MIN_VOTES = 1000`
(`server/src/features/pool/import.ts`). The README's "IMDb's best-known titles" in its feature list stays: it is the
pitch, not UI text, and the research did not cover it.

**Ticket:** none moved; the board was not reachable from this session.
**Commits:** `9709f01` (web and the design note) and this commit (corpus).
**Checks run:** `npm run check` (exit 0, `format.test.ts` with the new line). The browser specs from `web/` against
`npm run dev` with a scratch database and a seeded scratch account in the session's scratch folder, as
`docs/getting-started.md` runs them: 46 passed, 62 skipped (the screenshot cases). `shots.spec.ts` for the Rate,
Rate swipe, Title and Search screens: the card reads `IMDb 7.0 (704K votes)` on one line at 390 px, the title page's
range `2017 to 2020`. `bash corpus/lint.sh`.
**Checks skipped:** a screenshot of a missing score (the stand-in title has all three).
**Owner steps:** `node cli.ts lantern deploy` from vps-deploy.
