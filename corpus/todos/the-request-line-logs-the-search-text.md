---
title: The request line logs the search text
created: 2026-12-22
status: promoted
---

Promoted on 2026-12-24 to [brief 52](../briefs/todo/52-the-log-keeps-no-search-text.md).

Fastify's own "incoming request" line logs the whole address, so `GET /v1/search` puts the typed words in the log
(`server/src/server.ts`, `logger: true`). [Brief 47](../briefs/done/47-the-log-says-what-went-wrong.md) left the
query out of the line for an unexpected fault and left this one alone on purpose. A request serializer that logs the
path without the query would cover it.
