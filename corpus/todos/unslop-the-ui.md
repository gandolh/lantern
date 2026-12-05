---
title: Unslop Lantern's UI text and look
created: 2026-12-01
status: promoted (brief 31, [31-unslop-the-ui](../briefs/done/31-unslop-the-ui.md))
---

The findings and the reasons are in [the wiki page](../wiki/ai-tells.md). This todo waits for the owner's go on it
and on its four owner calls. No brief is filed yet. Promoted 2026-12-02: the Suggestions opening paragraph (brief 28 removes it; it had no row here). Quoted strings keep the source's curly apostrophes.

## The words

### Series years

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/format.ts:18` | `` `${title.year}–` `` | `` `${title.year} to now` `` | 13 |
| `web/src/format.test.ts:16` | `.toBe("2019–")` | `.toBe("2019 to now")` | 13 (test moves with the string) |

### Title page

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/TitlePage.tsx:254` | `"–"` (the blank for a missing IMDb score) | `"none"` | 13 |
| `web/src/TitlePage.tsx:257` | `"–"` (no Rotten Tomatoes score) | `"none"` | 13 |
| `web/src/TitlePage.tsx:258` | `"–"` (no Metacritic score) | `"none"` | 13 |

### Rate

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/RatePage.tsx:319` | `({votes(title.votes)})` | `({votes(title.votes)} votes)` | 11 (the board draws "(704K votes)") |

### Lists and account

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/ListPage.tsx:133` | ` That didn’t work. Try again.` | ` Couldn’t undo. Try again.` | 11, 27 |
| `web/src/ListPage.tsx:157` | `No longer in Lantern’s title list` | `No longer in Lantern’s list` | 11 |
| `web/src/AccountPage.tsx:93` | `Couldn’t read the title list.` | `Couldn’t read Lantern’s list.` | 11 |

### Search

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `web/src/SearchPage.tsx:62` | `Type a title. Lantern searches its own list of IMDb’s best-known films and series.` | `Type a title. Lantern searches its own list of films and series with a thousand IMDb votes or more.` | 27 |

## The look

No Change rows. The detector found 0 hits, and the one finding that is a real tell (a thin border with a soft shadow on
cards) is drawn on the approved board, so it is an owner call on the wiki page.
