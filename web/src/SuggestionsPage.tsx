import { suggestionsResponseSchema, type TitleKind } from "@lantern/shared";
import { useEffect, useState } from "react";
import { Button } from "./components/ui/Button";
import { EMPTY_BOX, PAGE_TITLE } from "./looks";
import { request } from "./api";
import { Link } from "./Link";
import { ErrorLine } from "./States";
import { GridLoading, SuggestionGrid } from "./SuggestionGrid";
import { useQuery } from "./useQuery";
import { SuggestionKinds } from "./SuggestionKinds";
import { savedView, ViewToggle, type SuggestionView } from "./ViewToggle";

const TITLES = { all: "Suggestions", movie: "Film suggestions", series: "Series suggestions" } as const;

export function SuggestionsPage({ kind }: { kind?: TitleKind }) {
  const [view, setView] = useState<SuggestionView>(savedView);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const list = useQuery(`suggestions:${kind ?? "all"}`, (signal) => {
    const params = new URLSearchParams({ limit: "30" });
    if (kind) params.set("kind", kind);
    return request("GET", `/v1/suggestions?${params}`, (v) => suggestionsResponseSchema.parse(v), { signal });
  });

  useEffect(() => {
    document.title = `${TITLES[kind ?? "all"]} · Lantern`;
  }, [kind]);

  const shown = list.data?.suggestions.filter((item) => !gone.has(item.title.imdbId)) ?? [];

  return (
    <section className="mx-auto max-w-[1120px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>Suggestions</h1>
        <ViewToggle view={view} onChange={setView} />
      </div>
      <div className="mb-6">
        <SuggestionKinds kind={kind} />
      </div>

      {list.status === "error" && (
        <div className="grid justify-items-start gap-2 rounded-card bg-surface p-4 shadow-card">
          <ErrorLine>Couldn’t load suggestions. {list.error.message}</ErrorLine>
          <Button onClick={list.refresh}>Try again</Button>
        </div>
      )}
      {list.status === "loading" && !list.data && <GridLoading />}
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
      {list.data && list.data.liked > 0 && shown.length === 0 && (
        <p className="m-0 text-small text-ink-muted">Nothing left to suggest from what you rated. Rate a few more.</p>
      )}
      {shown.length > 0 && (
        <SuggestionGrid
          items={shown}
          busy={list.status === "loading"}
          onGone={(id) => setGone((all) => new Set(all).add(id))}
        />
      )}
    </section>
  );
}
