# Lantern

Rate the films and series you have watched and get told what to watch next, with a reason. It's a self-hosted take on
taste.io for one person.

<p align="center">
  <img src="docs/images/hero.webp" width="100%" alt="The Suggestions page on a desktop: a grid of posters, each with the year, film or series, a line such as Because you liked Quiet Tide, and a four-step rating bar from red to green">
</p>

**Status:** Personal tool, live. The [status page](corpus/wiki/status.md) says what was built when.

The magic lantern was the projector before cinema.

## What it does

- You rate a title awful, meh, good or amazing. Or you mark it not interested, or save it for later. It holds one of
  those at a time, and you can change it anywhere the title shows.
- Rating cards deal IMDb's best-known titles you haven't marked, one by one. Tap a rating, or swipe right to save, left
  to refuse and up to skip. On a desktop the keys 1 to 4, the arrows and Z do the same.
- Suggestions rank everything you haven't marked by the genres, directors and writers of what you have, dislikes
  included. Each one names the title that put it there.
- A title's page has the plot, the people, and the IMDb, Rotten Tomatoes and Metacritic scores.
- Search covers about 66,000 films and series, all on your own disk.

The ranking is arithmetic you can read in [one file](server/src/features/suggestions/score.ts). No model runs, and it never shows a match percentage. There are no
friends, no feeds and no "where to stream", which is most of what taste.io puts around the ratings.

## Screenshots

| Rating cards | Suggestions as a deck | A title you rated meh |
|---|---|---|
| ![The rating page on a phone: a card for Amber Border with its year, runtime, genres, IMDb score and plot, four rating steps, and buttons for not interested, skip and want to watch](docs/images/rate-phone.webp) | ![Suggestions as a deck on a phone: the card for Copper Kitchen with Because you liked Quiet Tide, its plot and the four rating steps](docs/images/deck-phone.webp) | ![The page of Distant Harbour on a phone: a series of three seasons from 2017 to 2020, its IMDb score, Meh chosen under Your verdict, and the plot](docs/images/title-phone.webp) |

Every title, plot and score here is invented. The posters are the ones Lantern draws when a title has none.
[docs/images/shots.md](docs/images/shots.md) says how to take the pictures again.

## How it works

The owner runs an import by hand. It streams IMDb's free data files and keeps every title with at least 1,000 votes.
Search, the cards and the suggestions read only that list. When you open a title in full, the server asks OMDb once and
keeps the answer, poster included. The browser talks to Lantern and to nothing else, and no job runs in the background.

There are three npm workspaces. `shared` is the API contract as zod schemas, `server` is Fastify on SQLite, and `web` is
React on Vite. [docs/architecture.md](docs/architecture.md) has the diagram and the path of one request.

## Run it locally

You need Node 26 or later.

```bash
npm ci
cp .env.example .env
npm run seed -w @lantern/server            # makes your account, asks for a username and password
npm run titles:import -w @lantern/server   # streams about 310 MB from IMDb, half a minute
npm run dev
```

Open <http://localhost:5180/lantern/>. The API is on `127.0.0.1:8810`. Every setting in `.env` may stay empty. Without
`OMDB_API_KEY` you get no posters, plots, people or scores, and the rest works. A
[free key](https://www.omdbapi.com/apikey.aspx) allows 1,000 requests a day.

[docs/getting-started.md](docs/getting-started.md) covers the settings, the tests and sign-in with Ward.

## Project layout

| Path | What lives there |
|---|---|
| `shared/` | The API contract |
| `server/` | Ratings, the title list and its import, OMDb, posters, suggestions, sign-in |
| `web/` | The page, and its browser tests in `web/e2e/` |
| `infrastructure/` | The API's Dockerfile and compose file |
| `docs/` | Setup, architecture, the design, and the images used here |
| `corpus/` | The project's wiki and the briefs that built it |

## Docs

- [docs/](docs/README.md): getting started, architecture, the design and the deploy steps
- [corpus/](corpus/index.md): decisions and their reasons, the data model, where things stand

## Credits

Information courtesy of IMDb (<https://www.imdb.com>). Used with permission. IMDb's data is used for personal,
non-commercial use only. Details and scores come from [OMDb](https://www.omdbapi.com/) (CC BY-NC 4.0). Lantern is not
endorsed by or affiliated with IMDb.

## License

No license yet; all rights reserved.
