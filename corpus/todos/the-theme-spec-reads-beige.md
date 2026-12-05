---
title: The theme spec still expects the beige page
created: 2026-12-05
status: open
---

Found by brief 30 on 2026-12-05. `web/e2e/theme.spec.ts` expects the page colour `rgb(246, 242, 236)` (`#f6f2ec`)
light and `rgb(20, 17, 15)` (`#14110f`) dark, the beige page from before
[brief 23](../briefs/done/23-the-page-sits-on-gray-not-beige.md). The stylesheet's `--color-page` has been
`light-dark(#eceef1, #111316)` since then, so both of the spec's tests fail on `main`, before brief 30 and after it,
at the first colour check, and the rest of each test never runs.

With the four colour literals changed to `rgb(236, 238, 241)` and `rgb(17, 19, 22)`, both tests pass (brief 30 ran
such a copy once and deleted it). The fix is those four literals; nothing else in the spec is stale.
