# Brief 38: A title page shows the rating you gave

**Depends on:** none.

**Builder:** Sonnet: the picker follows its input.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

A title's page shows your verdict on it, however you got there.

`web/src/TitlePage.tsx:48-62` draws the page as soon as either the title or its OMDb record is there. When the record
comes first, the state is still unknown and `StatePicker` starts with `null`. It keeps its first value in `useState`
(`web/src/StatePicker.tsx:62`) and never takes the real one, so a rated film looks unrated. A tap on another rating
then replaces the old one without the person knowing there was one.

A title that left the list Lantern imported can have a verdict too. `GET /v1/titles/:id` answers 404 for it, while
`GET /v1/titles/:id/state` still says "amazing". The page shows it as unrated. Run on 2026-12-22.

## Decisions

All settled. None is open.

- **The picker isn't drawn until the state is known.** Its place shows a skeleton of the same size, so nothing jumps.
- **If the title isn't in the list Lantern imported** (a 404), the page asks `/v1/titles/:id/state` and draws the picker
  with that answer.
- **If loading the state failed**, the page says so where the picker would be, with a retry.

## Files you OWN

- `web/src/TitlePage.tsx` and its test

## Files you must NOT touch

- `web/src/StatePicker.tsx`, the server

## What to do

1. Write the test: the record answers first, the title with a rating answers second. Then one with a 404 for the title
   and a stored "amazing".
2. Pass on whether the state is known, and draw the picker only then.

## Acceptance

- In both tests the rating is selected, and the picker never appears without it first.
- `npm run check` exits 0. Deploy step: web only, the owner's.

## Outcome (2026-12-22)

Built as written, in the commit ending in "(brief 38)".

- `TitlePage.tsx` draws the picker from the title's state, or, after a 404, from `/v1/titles/:id/state`. Until one of
  them has answered, a skeleton of the picker's size stands in its place. A failed state request says "Couldn’t load your
  verdict." with a retry.
- `TitlePage.test.tsx` is new; its three tests failed before the repair.
- A title that is out of the list and has no OMDb record still shows "Not in Lantern’s list", with no picker.
- The skeleton's size was not looked at in a browser. Web only deploy.
