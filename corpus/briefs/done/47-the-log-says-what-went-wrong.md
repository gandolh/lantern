# Brief 47: The log says what went wrong

**Depends on:** none.

**Builder:** Sonnet: one line and a test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

When the server fails in a way nobody expected, the log says what failed and where.

The page then tells the person "Lantern hit an error; see its log". But `server/src/plugins/errors.ts:34` logs only
the error's name and code. A search over a table with a missing column leaves
`{"name":"SqliteError","code":"SQLITE_ERROR"}`: no column, no file, no address. A plain mistake in the code would
leave only `{"name":"TypeError"}`. So a fault that happens once can't be found afterwards.

## Decisions

All settled. None is open.

- **An unhandled error is logged whole,** with its message, its stack and its cause, and with the request's method and
  path.
- **The path is logged without its query,** so what someone searched for stays out of the line.
- **The line for a reply that fails its schema stays as it is.** Its error holds the reply.
- **The answer to the browser stays as it is.**

## Files you OWN

- `server/src/plugins/errors.ts` and a test for it
- `README.md` and `corpus/wiki/status.md`, only the words about the deploy

## Files you must NOT touch

- `server/src/features/sources/`, the logger's own settings

## What to do

1. Write a test with a route that throws, and read the log line.
2. The OMDb key is in the address of the calls to OMDb. `server/src/features/sources/http.ts:44-58` already turns a
   failed call into an error without that address. Add a test that keeps it so: a `fetch` that fails with the address
   in its message.
3. The README (line 11) and three places in the status page say that Lantern isn't deployed. It is live. Correct them.

## Acceptance

- The line has the message, a stack that names the file, the method and the path. The answer has none of them.
- The key isn't in any log line of the second test.
- `npm run check` exits 0. Deploy step: server only, the owner's.

## Outcome (2026-12-22)

Built in the commit ending in (brief 47). An unhandled error is logged with its message, stack and cause, the method and the path without its query. Two tests: a route that throws, and an OMDb call whose `fetch` fails with the address in its message, which keeps the key out of every log line. The README and the status page no longer say Lantern isn't deployed.

**Owner steps:** `node cli.ts lantern server` from the vps-deploy checkout.
