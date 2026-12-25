# README images

How each image was made, so the next refresh is a re-run. Retake an image when the screen it shows changes.

| File | Shows | Viewport | Taken |
|---|---|---|---|
| hero.webp | Suggestions, the home page, as the grid | 1280×800 @2x | 2026-12-25 |
| rate-phone.webp | A rating card, the swipe hint, the four steps and the three actions | iPhone 14 (390×664 @3x) | 2026-12-25 |
| deck-phone.webp | Suggestions as the deck, with the reason line | iPhone 14 | 2026-12-25 |
| title-phone.webp | A title rated meh: the facts, the verdict and the plot | iPhone 14 | 2026-12-25 |

## Taking them again

[web/e2e/readme-shots.spec.ts](../../web/e2e/readme-shots.spec.ts) takes all four, in the light theme. Nothing on
screen comes from IMDb or OMDb: the spec answers `/lantern-api/v1/**` with the invented titles in
[web/e2e/data.ts](../../web/e2e/data.ts), and the poster route says 404, so every poster is the one Lantern draws. The
app runs with no `OMDB_API_KEY`, an empty scratch database and one seeded account.

```bash
export LANTERN_DB=/tmp/lantern-shots.sqlite OMDB_API_KEY=
export SEED_USERNAME=demo SEED_PASSWORD="$(openssl rand -hex 12)"   # never written to a file
npm run seed -w @lantern/server
npm run dev &

cd web
README_SHOTS_DIR=/tmp/lantern-shots LANTERN_DEMO_USER=demo LANTERN_DEMO_PASSWORD="$SEED_PASSWORD" \
  npx playwright test readme-shots
```

Then turn each PNG into WebP with `ffmpeg -i <shot>.png -c:v libwebp -quality 82 <name>.webp`.

For comparing a build with a design, `web/e2e/shots.spec.ts` writes every screen at 1280 and 390 px in both themes when
`SHOTS_DIR` is set.
