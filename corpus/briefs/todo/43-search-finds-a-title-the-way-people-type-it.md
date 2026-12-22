# Brief 43: Search finds a title the way people type it

**Depends on:** none.

**Builder:** Opus: one query and its order, with a list of cases.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A search without the apostrophe or the hyphen finds the film, and a year narrows it.

`server/src/features/pool/normalise.ts` turns punctuation into a space, so "Schindler's List" is stored as `schindler
s list`. The search wants every typed word inside that text (`server/src/features/pool/store.ts:68-84`). So these find
nothing today: `spiderman`, `xmen`, `walle`, `mash`, `schindlers list`, `oceans eleven`, `dont look up`, `its a
wonderful life`. The page then says the title isn't in the list or has too few votes, which is wrong. A year finds
nothing either: `dune` gives both films, and `dune 2021` gives none.

## Decisions

All settled. None is open.

- **A word also matches the title with its spaces removed.** The query does this over the stored text, so no new
  import is needed. `normaliseTitle` stays as it is.
- **A last word that is a year from 1800 to 2099 also matches the title's first year,** when at least one other word
  is typed. `blade runner 2049` still finds the film by its name.
- **The order is:** the exact title, titles that start with the words, titles that hold every word as today, then the
  rest, each by votes. So a match across a gap ("hero" inside "the rose") never comes before a real one.
- **At most thirty results, as today.**

## Files you OWN

- `server/src/features/pool/store.ts` and `server/src/features/pool/routes.test.ts`

## Files you must NOT touch

- `server/src/features/pool/normalise.ts`, `server/src/features/pool/import.ts`, `web/src/SearchPage.tsx`

## What to do

1. Write a table of cases in the test: the searches above, their forms with punctuation, `dune`, `dune 2021`, `dune
   (1984)`, `2012`, `blade runner 2049`, and `hero` with both "Hero" and "The Rose" in the list.
2. Change the query. A trial over 65,000 made-up titles took about 30 ms a search, against 20 ms today, so it needs no
   index.

## Acceptance

- Every case finds its title, and what is found today is still found in the same order.
- `hero` gives "Hero" before "The Rose".
- `npm run check` exits 0. Deploy step: server only, the owner's.
