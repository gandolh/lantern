import {
  MAX_EXCLUDED_SUGGESTIONS,
  suggestionsResponseSchema,
  type Suggestion,
  type TitleKind,
  type TitleState,
} from "@lantern/shared";
import { useEffect, useRef, useState } from "react";
import { Button } from "./components/ui/Button";
import { EMPTY_BOX, PAGE_TITLE } from "./looks";
import { request } from "./api";
import { Link } from "./Link";
import { ErrorLine, Loading } from "./States";
import { SuggestionDeck } from "./SuggestionDeck";
import { GridLoading, SuggestionGrid } from "./SuggestionGrid";
import { saveState } from "./titlesApi";
import { UndoLine } from "./UndoLine";
import type { DeckAction, NotUndone } from "./useDeck";
import { useScrollBack } from "./useEntry";
import { useQuery } from "./useQuery";
import { SuggestionKinds } from "./SuggestionKinds";
import { savedView, ViewToggle, type SuggestionView } from "./ViewToggle";

/** A verdict saved from the grid. */
interface Change {
  item: Suggestion;
  verdict: TitleState;
}

const TITLES = { all: "Suggestions", movie: "Film suggestions", series: "Series suggestions" } as const;

export function SuggestionsPage({ kind }: { kind?: TitleKind }) {
  const [view, setView] = useState<SuggestionView>(savedView);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [last, setLast] = useState<Change | null>(null);
  const [undoFailed, setUndoFailed] = useState<Change | null>(null);
  const undoing = useRef<Change | null>(null);
  // Tiles brought back by Undo. An answer asked for while they were gone doesn't have them.
  const [returned, setReturned] = useState<Suggestion[]>([]);
  const [focused, setFocused] = useState<string | null>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const [notUndone] = useState<NotUndone<Suggestion>>(() => new Map());
  const list = useQuery(`suggestions:${kind ?? "all"}`, (signal) => suggestionsFor(kind, newestFirst(gone), signal));
  useScrollBack(list.status === "ok");

  useEffect(() => {
    document.title = `${TITLES[kind ?? "all"]} · Lantern`;
  }, [kind]);

  const answered = list.data?.suggestions ?? [];
  const back = returned.filter((item) => answered.every((other) => other.title.imdbId !== item.title.imdbId));
  const titles = [...back, ...answered];
  const shown = titles.filter((item) => !gone.has(item.title.imdbId));
  const deckReady = view === "deck" && list.data !== undefined && list.data.liked > 0 && titles.length > 0;
  const nothingLeft = list.status === "ok" && list.data.liked > 0 && answered.length === 0 && shown.length === 0;

  const usedUp = view === "grid" && list.status === "ok" && answered.length > 0 && shown.length === 0;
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
  // The line and the focus it moves belong to the grid as it is now.
  const forget = () => {
    setLast(null);
    setFocused(null);
  };
  const changeView = (next: SuggestionView) => {
    forget();
    setView(next);
  };
  const rated = (item: Suggestion, verdict: TitleState) => {
    setGone((all) => new Set(all).add(item.title.imdbId));
    setFocused(null);
    setLast({ item, verdict });
  };
  const undo = () => {
    if (!last || undoing.current === last) return;
    const change = last;
    const { imdbId } = change.item.title;
    undoing.current = change;
    saveState(imdbId, null).then(
      () => {
        // The line goes with the focus on it, so the tile takes the focus.
        if (line.current?.contains(document.activeElement)) setFocused(imdbId);
        setGone((all) => {
          const kept = new Set(all);
          kept.delete(imdbId);
          return kept;
        });
        setReturned((all) => [change.item, ...all.filter((item) => item.title.imdbId !== imdbId)]);
        // A newer verdict's line stays.
        setLast((now) => (now === change ? null : now));
      },
      () => {
        if (undoing.current === change) undoing.current = null;
        setUndoFailed(change);
      },
    );
  };
  const kinds = <SuggestionKinds kind={kind} />;

  return (
    <section className="mx-auto max-w-[1120px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>Suggestions</h1>
        <ViewToggle view={view} onChange={changeView} />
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

      {view === "grid" && last && (
        <UndoLine
          ref={line}
          title={last.item.title.title}
          verdict={last.verdict}
          failed={undoFailed === last}
          onUndo={undo}
        />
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
        <SuggestionGrid items={shown} busy={list.status === "loading"} focused={focused} onGone={rated} />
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
