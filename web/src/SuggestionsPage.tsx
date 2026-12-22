import { MAX_EXCLUDED_SUGGESTIONS, suggestionsResponseSchema, type Suggestion, type TitleKind } from "@lantern/shared";
import { useEffect, useState } from "react";
import { Button } from "./components/ui/Button";
import { EMPTY_BOX, PAGE_TITLE } from "./looks";
import { request } from "./api";
import { Link } from "./Link";
import { ErrorLine, Loading } from "./States";
import { SuggestionDeck } from "./SuggestionDeck";
import { GridLoading, SuggestionGrid } from "./SuggestionGrid";
import type { DeckAction, NotUndone } from "./useDeck";
import { useScrollBack } from "./useEntry";
import { useQuery } from "./useQuery";
import { SuggestionKinds } from "./SuggestionKinds";
import { savedView, ViewToggle, type SuggestionView } from "./ViewToggle";

const TITLES = { all: "Suggestions", movie: "Film suggestions", series: "Series suggestions" } as const;

export function SuggestionsPage({ kind }: { kind?: TitleKind }) {
  const [view, setView] = useState<SuggestionView>(savedView);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [notUndone] = useState<NotUndone<Suggestion>>(() => new Map());
  const list = useQuery(`suggestions:${kind ?? "all"}`, (signal) => suggestionsFor(kind, newestFirst(gone), signal));
  useScrollBack(list.status === "ok");

  useEffect(() => {
    document.title = `${TITLES[kind ?? "all"]} · Lantern`;
  }, [kind]);

  const shown = list.data?.suggestions.filter((item) => !gone.has(item.title.imdbId)) ?? [];
  const deckReady =
    view === "deck" && list.data !== undefined && list.data.liked > 0 && list.data.suggestions.length > 0;
  const nothingLeft = list.status === "ok" && list.data.liked > 0 && list.data.suggestions.length === 0;

  const usedUp = view === "grid" && list.status === "ok" && list.data.suggestions.length > 0 && shown.length === 0;
  const { refresh } = list;
  useEffect(() => {
    if (usedUp) refresh();
  }, [usedUp, refresh]);

  const mark = (item: Suggestion, action: DeckAction, on: boolean) => {
    const set = action.kind === "skip" ? setSkipped : setGone;
    set((all) => {
      const next = new Set(all);
      next.delete(item.title.imdbId);
      if (on) next.add(item.title.imdbId);
      return next;
    });
  };
  // The server knows nothing of a skip. It knows a verdict only once the save has arrived.
  const deal = (held: string[]) =>
    suggestionsFor(kind, [...held, ...newestFirst(skipped), ...newestFirst(gone)]).then(
      ({ suggestions }) => suggestions,
    );
  const kinds = <SuggestionKinds kind={kind} />;

  return (
    <section className="mx-auto max-w-[1120px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>Suggestions</h1>
        <ViewToggle view={view} onChange={setView} />
      </div>
      {deckReady ? (
        <SuggestionDeck
          first={shown.filter((item) => !skipped.has(item.title.imdbId))}
          kinds={kinds}
          deal={deal}
          onLeave={(item, action) => mark(item, action, true)}
          onBack={(item, action) => mark(item, action, false)}
          notUndone={notUndone}
        />
      ) : (
        <div className="mb-6">{kinds}</div>
      )}

      {list.status === "error" && (
        <div className="grid justify-items-start gap-2 rounded-card bg-surface p-4 shadow-card">
          <ErrorLine>Couldn’t load suggestions. {list.error.message}</ErrorLine>
          <Button onClick={list.refresh}>Try again</Button>
        </div>
      )}
      {view === "deck" && list.status === "loading" && !list.data && <Loading />}
      {view === "grid" && (usedUp || (list.status === "loading" && shown.length === 0)) && <GridLoading />}
      {list.data && list.data.liked === 0 && (
        <div className={EMPTY_BOX}>
          <p className="m-0 mb-2">Rate a few titles you liked, good or amazing, and suggestions show up here.</p>
          <p className="m-0 text-small text-ink-muted">
            <Link to={{ page: "rate" }}>Rate some cards</Link> or{" "}
            <Link to={{ page: "search", query: "" }}>search for a favourite</Link>. Not interested isn’t a rating, so it
            doesn’t shape these.
          </p>
        </div>
      )}
      {nothingLeft && (
        <p className="m-0 text-small text-ink-muted">Nothing left to suggest from what you rated. Rate a few more.</p>
      )}
      {view === "grid" && shown.length > 0 && (
        <SuggestionGrid
          items={shown}
          busy={list.status === "loading"}
          onGone={(id) => setGone((all) => new Set(all).add(id))}
        />
      )}
    </section>
  );
}

const newestFirst = (ids: ReadonlySet<string>): string[] => [...ids].reverse();

function suggestionsFor(kind: TitleKind | undefined, exclude: readonly string[], signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: "30" });
  if (kind) params.set("kind", kind);
  const ids = [...new Set(exclude)].slice(0, MAX_EXCLUDED_SUGGESTIONS);
  if (ids.length > 0) params.set("exclude", ids.join(","));
  return request("GET", `/v1/suggestions?${params}`, (v) => suggestionsResponseSchema.parse(v), { signal });
}
