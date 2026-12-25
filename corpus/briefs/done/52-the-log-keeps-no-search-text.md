# Brief 52: The log keeps no search text

**Depends on:** none.

**Builder:** Sonnet: one request serializer, one field and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The server's log holds the words that people typed into the search. Each request is logged with its whole address, and
a search
carries its text there. The log is for finding faults, and nobody needs those words for that.

`server/src/server.ts:33` starts the server with `logger: true`, and `server/src/app.ts:99` hands that to Fastify. Its
own "incoming
request" line logs `url` with the query, so `GET /v1/search` (`server/src/features/titles/routes.ts:35`) writes the
text down. Brief
47 took the query out of the line for an unexpected fault and left this one for later. A second line has it too: the
one for a reply
that fails its schema (`server/src/plugins/errors.ts:25-31`). Read in the code, not run.

## Decisions

All settled. None is open.

- **A request serializer logs the path without the query,** for every route, not only the search. One rule is easier
  to keep than a
  list of routes, and other addresses carry things that don't belong in a log either.
- **It is set in `buildApp`,** where the logger is handed on, so it holds for `true` and for the settings a test
  gives. The tests then
  see what the live server does.
- **Every other field stays as Fastify writes it:** method, host, remote address and port. Whoever reads the log finds
  the same line
  with a shorter address.
- **The line for a reply that fails its schema logs the path too,** as the line for an unexpected fault does. Brief 47
  kept that line
  as it is because its error holds the reply. That part stays, only the address gets shorter.
- **One small function cuts the query,** used in the three places.
- **Lines that were logged before stay as they are.** No log file is touched. Nothing stored changes, and nobody sees
  a difference on
  the page.

## Files you OWN

- `server/src/app.ts`, `server/src/plugins/errors.ts`, `server/src/plugins/errors.test.ts`

## Files you must NOT touch

- `server/src/features/`, `server/vendor/`

## What to do

1. In `server/src/plugins/errors.test.ts`, which already collects the log's lines, search for an invented text through
   the real
   route and see it in the
   "incoming request" line. Then a reply that fails its schema, on an address with a query.
2. The function, the serializer and the changed field.
3. Read every line that the two requests leave, not only the ones you expect.

## Acceptance

- After a search, a page of the list with a filter and a failing route with a query, none of the log's lines holds any
  of the invented
  text.
- The "incoming request" line still has the method, the path, the host and the remote address.
- A server started from the checkout with a temporary database, asked with `curl` for a search, prints the path alone.
  The builder
  pastes the line into the outcome note.
- The tests already in `server/src/plugins/errors.test.ts` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending in (brief 52). `buildApp` gives Fastify a request serializer that logs the path without the
query, for `true` and for settings alike. The line for a reply that fails its schema has `path` where it had `url`, as
the line for an unexpected fault does. `withoutQuery` in `server/src/plugins/errors.ts` cuts the query in all three.

A server with a temporary database and invented titles was asked eleven things with `curl`: searches, a filtered list,
refused queries, an address with no route, a reply that fails its schema, a fault. Before, 10 of its log lines held a
query or the invented text; after, none did. A search for "wombat letters" now prints (time, pid and host name left
out):

```
{"level":30,"reqId":"req-4","req":{"method":"GET","url":"/v1/search","host":"127.0.0.1:8932","remoteAddress":"127.0.0.1","remotePort":49990},"msg":"incoming request"}
```

The four new tests give the app a log of their own; that `logger: true` follows the rule was seen on that server only.

**Owner steps:** `node cli.ts lantern server` from the vps-deploy checkout. Lines logged before that stay as they are.
