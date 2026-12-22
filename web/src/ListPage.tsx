import {
  listResponseSchema,
  type ListName,
  type ListResponse,
  type ListRow,
  type Rating,
  type TitleKind,
  type TitleState,
} from "@lantern/shared";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "./components/ui/Button";
import { cn } from "./lib/cn";
import { CheckIcon } from "./Icons";
import { EMPTY_BOX, NOTICE } from "./looks";
import { ErrorLine, Loading } from "./States";
import { request } from "./api";
import { STATE_LABELS } from "./StatePicker";
import { saveState } from "./titlesApi";
import { TitleRow } from "./TitleRow";
import { useEntry, useKind, useScrollBack, useVisit } from "./useEntry";
import { useQuery } from "./useQuery";
import { KindFilter } from "./KindFilter";

export interface ListChoice {
  list: ListName;
  rating?: Rating;
}

/** The ratings saved on this page, which the loaded rows don't have, and the change Undo would take back. */
interface Edits {
  states: ReadonlyMap<string, TitleState | null>;
  last: { row: ListRow; from: TitleState | null; to: TitleState | null } | null;
}

const NO_EDITS: Edits = { states: new Map(), last: null };

function stateNow(states: Edits["states"], row: ListRow): TitleState | null {
  const saved = states.get(row.title.imdbId);
  return saved === undefined ? row.state : saved;
}

/** The counts of an answer, moved by the changes saved since. */
function countsNow(answer: ListResponse, more: readonly ListRow[], states: Edits["states"]): ListResponse["counts"] {
  const counts = { ...answer.counts };
  for (const row of [...answer.rows, ...more]) {
    const state = stateNow(states, row);
    if (state === row.state) continue;
    counts[row.state] -= 1;
    if (state !== null) counts[state] += 1;
  }
  return counts;
}

function belongs(choice: ListChoice, state: TitleState | null): boolean {
  if (state === null) return false;
  if (choice.list === "watchlist") return state === "want_to_watch";
  if (choice.list === "not-interested") return state === "not_interested";
  return choice.rating
    ? state === choice.rating
    : state === "awful" || state === "meh" || state === "good" || state === "amazing";
}

function fetchList(
  choice: ListChoice,
  kind: TitleKind | undefined,
  cursor: string | undefined,
  signal?: AbortSignal,
): Promise<ListResponse> {
  const params = new URLSearchParams();
  if (choice.rating) params.set("rating", choice.rating);
  if (kind) params.set("kind", kind);
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return request("GET", `/v1/lists/${choice.list}${query ? `?${query}` : ""}`, (v) => listResponseSchema.parse(v), {
    signal,
  });
}

/** The first pages of a list in one answer: this many, or as many as there still are. */
async function fetchPages(
  choice: ListChoice,
  kind: TitleKind | undefined,
  pages: number,
  signal: AbortSignal,
): Promise<ListResponse> {
  const list = await fetchList(choice, kind, undefined, signal);
  for (let loaded = 1; loaded < pages && list.next !== null; loaded += 1) {
    const page = await fetchList(choice, kind, list.next, signal);
    list.rows.push(...page.rows);
    list.next = page.next;
  }
  return list;
}

const asPages = (value: unknown): number =>
  typeof value === "number" && Number.isInteger(value) && value > 1 ? value : 1;

/** How many pages of rows the list shows. A new tab or kind starts from one again. */
export const usePages = () => useEntry("pages", asPages);

export function TitleList({
  choice,
  empty,
  tabs,
  onCounts,
}: {
  choice: ListChoice;
  empty: ReactNode;
  tabs?: ReactNode;
  /** Gets the counts with each answer and after each saved change. */
  onCounts?: (counts: ListResponse["counts"]) => void;
}) {
  const [kind, setKind] = useKind();
  const [pages, setPages] = usePages();
  const visit = useVisit();
  const key = `${choice.list}:${choice.rating ?? "all"}:${kind ?? "all"}#${visit}`;
  const first = useQuery(key, (signal) => fetchPages(choice, kind, pages, signal));
  useScrollBack(first.status === "ok");
  const [more, setMore] = useState<{ key: string; rows: ListRow[]; next: string | null } | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const { states, last } = edits;
  const [loadingMore, setLoadingMore] = useState(false);
  const [undoFailed, setUndoFailed] = useState(false);
  const [failedMoreKey, setFailedMoreKey] = useState<string | null>(null);

  // The extra rows and the changes belong to one answer, and start over with the next.
  const answer = first.status === "ok" ? first.data : null;
  const [shownAnswer, setShownAnswer] = useState(answer);
  if (shownAnswer !== answer) {
    setShownAnswer(answer);
    setMore(null);
    setGone(new Set());
    setEdits(NO_EDITS);
    setLoadingMore(false);
  }

  // A page asked for after another answer must not land in this list.
  const loading = useRef<AbortController | null>(null);
  useEffect(() => () => loading.current?.abort(), [answer]);

  const extra = more?.key === key ? more : null;
  const counts = useMemo(() => answer && countsNow(answer, extra?.rows ?? [], states), [answer, extra, states]);
  // Before the paint, so the numbers and the rows change together.
  useLayoutEffect(() => {
    if (counts) onCounts?.(counts);
  }, [counts, onCounts]);

  // The list was read again while a save was on its way, so the answer may have the change or not: ask once more.
  const onScreen = useRef(answer);
  useEffect(() => {
    onScreen.current = answer;
  }, [answer]);
  const readSince = () => answer === null || answer !== onScreen.current;

  const rows = [...(first.data?.rows ?? []), ...(extra?.rows ?? [])].filter((row) => !gone.has(row.title.imdbId));
  // While another list loads, `first` still holds the one before, whose cursor is not for this one.
  const next = extra ? extra.next : first.status === "ok" ? first.data.next : null;

  const showMore = () => {
    if (!next) return;
    const controller = new AbortController();
    loading.current = controller;
    setLoadingMore(true);
    setFailedMoreKey(null);
    fetchList(choice, kind, next, controller.signal).then(
      (page) => {
        if (controller.signal.aborted) return;
        setMore({ key, rows: [...(extra?.rows ?? []), ...page.rows], next: page.next });
        setLoadingMore(false);
        setPages(pages + 1);
      },
      () => {
        if (controller.signal.aborted) return;
        setFailedMoreKey(key);
        setLoadingMore(false);
      },
    );
  };

  const changed = (row: ListRow, state: TitleState | null) => {
    if (readSince()) {
      first.refresh();
      return;
    }
    const leaves = !belongs(choice, state);
    setEdits((before) => ({
      states: new Map(before.states).set(row.title.imdbId, state),
      last: leaves ? { row, from: stateNow(before.states, row), to: state } : before.last,
    }));
    if (!leaves) return;
    setGone((all) => new Set(all).add(row.title.imdbId));
    setUndoFailed(false);
  };

  const undo = () => {
    if (!last) return;
    const { row, from } = last;
    saveState(row.title.imdbId, from).then(
      () => {
        if (readSince()) {
          first.refresh();
          return;
        }
        setGone((all) => {
          const kept = new Set(all);
          kept.delete(row.title.imdbId);
          return kept;
        });
        setEdits((before) => ({ states: new Map(before.states).set(row.title.imdbId, from), last: null }));
      },
      () => setUndoFailed(true),
    );
  };

  return (
    <>
      {tabs}
      <div className="mb-5">
        <KindFilter
          kind={kind}
          onChange={(value) => {
            setKind(value);
            setPages(1);
          }}
        />
      </div>

      {last && (
        <p
          className={cn(
            NOTICE,
            "sticky top-[calc(var(--height-top)+8px)] z-notice m-0 mb-4 flex max-w-[460px] items-center gap-3 text-small",
          )}
          role="status"
        >
          <span className="text-ok">
            <CheckIcon />
          </span>
          <span>
            {last.row.title.title} {last.to === null ? "was cleared" : `is now ${STATE_LABELS[last.to].toLowerCase()}`}.{" "}
            <Button variant="link" onClick={undo}>
              Undo
            </Button>
            {undoFailed && <span className="text-danger"> Couldn’t undo. Try again.</span>}
          </span>
        </p>
      )}

      {first.status === "error" && (
        <div className="grid justify-items-start gap-2 rounded-card bg-surface p-4 shadow-card">
          <ErrorLine>Couldn’t load the list. {first.error.message}</ErrorLine>
          <Button onClick={first.refresh}>Try again</Button>
        </div>
      )}
      {first.status === "loading" && !first.data && <Loading rows={3} />}
      {first.status !== "loading" && first.data && rows.length === 0 && (
        <div className={cn(EMPTY_BOX, "[&_p]:m-0 [&_p+p]:mt-2 [&_p+p]:text-small [&_p+p]:text-ink-muted")}>{empty}</div>
      )}
      {rows.length > 0 && (
        <ul
          className="m-0 flex list-none flex-col gap-3 p-0 aria-busy:opacity-60 min-[900px]:gap-4"
          aria-busy={first.status === "loading" || undefined}
        >
          {rows.map((row) => (
            <TitleRow
              key={row.title.imdbId}
              item={{ ...row, state: stateNow(states, row) }}
              note={row.inPool ? undefined : <span className="text-ink-muted">No longer in Lantern’s list</span>}
              onChange={(state) => changed(row, state)}
            />
          ))}
        </ul>
      )}
      {next && (
        <div className="mt-4 grid justify-items-start gap-2">
          {failedMoreKey === key && <ErrorLine>Couldn’t load more. Try again.</ErrorLine>}
          <Button onClick={showMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Show more"}
          </Button>
        </div>
      )}
    </>
  );
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Lantern`;
  }, [title]);
}
