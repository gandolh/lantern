import {
  titleStateResponseSchema,
  type OmdbRecord,
  type PoolTitle,
  type Scores,
  type TitleState,
} from "@lantern/shared";
import { useEffect, type ReactNode } from "react";
import { Button } from "./components/ui/Button";
import { Facts } from "./Facts";
import { ExternalIcon } from "./Icons";
import { PAGE_TITLE, SECTION_CARD, SECTION_TITLE } from "./looks";
import { ErrorLine, Skel } from "./States";
import { cn } from "./lib/cn";
import { ApiError, request } from "./api";
import { kindLabel, runtime, votes, years } from "./format";
import { Link } from "./Link";
import { Poster } from "./Poster";
import { StatePicker } from "./StatePicker";
import { getRecord, getTitle } from "./titlesApi";
import { useQuery, type Query } from "./useQuery";

export function TitlePage({ id }: { id: string }) {
  const item = useQuery(id, (signal) => getTitle(id, signal));
  const record = useQuery(id, (signal) => getRecord(id, signal));
  const found = record.status === "ok" ? record.data.record : null;
  const name = item.data?.title.title ?? found?.title;

  useEffect(() => {
    if (name) document.title = `${name} · Lantern`;
  }, [name]);

  const missing = item.status === "error" && item.error instanceof ApiError && item.error.status === 404;
  // A title that left the list can still have a verdict, so it is asked for on its own.
  const stored = useQuery(missing ? id : null, (signal) =>
    request("GET", `/v1/titles/${id}/state`, (v) => titleStateResponseSchema.parse(v), { signal }),
  );
  if (item.status === "error" && !missing) {
    return (
      <section>
        <h1 className={PAGE_TITLE}>Couldn’t load this title</h1>
        <p className="text-ink-muted">
          {item.error.message} <Link to={{ page: "search", query: "" }}>Search instead</Link>
        </p>
      </section>
    );
  }
  if (missing && record.status !== "loading" && !found && stored.status !== "loading") {
    return (
      <section>
        <h1 className={PAGE_TITLE}>Not in Lantern’s list</h1>
        <p className="text-ink-muted">
          This title isn’t among the films and series Lantern imported from IMDb.{" "}
          <Link to={{ page: "search", query: "" }}>Search instead</Link>
        </p>
        {(stored.status === "error" || stored.data.row) && (
          <section className={cn(SECTION_CARD, "mt-6 max-w-160")} aria-labelledby="verdict-heading">
            <h2 id="verdict-heading" className={SECTION_TITLE}>
              Your verdict
            </h2>
            <Verdict id={id} name={id} listed={undefined} stored={stored} />
          </section>
        )}
      </section>
    );
  }
  const pool = item.status === "ok" && item.data.title.imdbId === id ? item.data : undefined;
  if (!pool && !found) {
    return (
      <section aria-busy="true">
        <p className="m-0 mb-3 text-small text-ink-muted">Loading…</p>
        <Skel className="h-40 w-full" />
      </section>
    );
  }
  return (
    <TitleView
      id={id}
      pool={pool?.title}
      verdict={<Verdict id={id} name={name ?? id} listed={pool} stored={stored} />}
      poolPoster={pool?.poster ?? false}
      record={found}
      recordQuery={record}
    />
  );
}

/** The picker keeps the first state it is given, so it is drawn only once the state is known. */
function Verdict({
  id,
  name,
  listed,
  stored,
}: {
  id: string;
  name: string;
  listed: { state: TitleState | null } | undefined;
  stored: Query<{ row: { state: TitleState } | null }>;
}) {
  const known = listed ?? (stored.status === "ok" ? { state: stored.data.row?.state ?? null } : undefined);
  if (known) return <StatePicker key={id} imdbId={id} state={known.state} title={name} />;
  if (stored.status === "error") {
    return (
      <div className="grid justify-items-start gap-2">
        <ErrorLine>Couldn’t load your verdict.</ErrorLine>
        <Button onClick={stored.refresh}>Try again</Button>
      </div>
    );
  }
  return (
    <div className="grid gap-2" aria-busy="true">
      <Skel className="h-6 w-full wide:h-9" />
      <Skel className="h-12 w-full wide:h-13" />
    </div>
  );
}

function TitleView({
  id,
  pool,
  verdict,
  poolPoster,
  record,
  recordQuery,
}: {
  id: string;
  pool: PoolTitle | undefined;
  verdict: ReactNode;
  poolPoster: boolean;
  record: OmdbRecord | null;
  recordQuery: Query<{ record: OmdbRecord | null }>;
}) {
  const title = pool?.title ?? record?.title ?? id;
  const kind = pool?.kind ?? (record?.type === "series" ? "series" : "movie");
  const year = pool
    ? years(pool)
    : record
      ? years({ kind, year: record.year, endYear: record.ongoing ? null : record.endYear })
      : null;
  const length = record?.seasons
    ? `${record.seasons} season${record.seasons === 1 ? "" : "s"}`
    : runtime(pool?.runtime ?? record?.runtime ?? null);
  const genres = pool?.genres ?? record?.genres ?? [];

  return (
    <>
      <article className="grid grid-cols-[120px_minmax(0,1fr)] items-start gap-x-4 gap-y-6 wide:grid-cols-[260px_minmax(0,1fr)] wide:gap-x-10">
        <div className="wide:row-span-3">
          <Poster
            key={`${poolPoster}-${record?.hasPoster}`}
            imdbId={id}
            title={title}
            has={poolPoster || (record?.hasPoster ?? false)}
            size="large"
          />
        </div>
        <header className="flex min-w-0 flex-col gap-2">
          <h1 className="m-0 font-display text-page-title text-balance wrap-break-word text-ink wide:text-display">
            {title}
          </h1>
          <div className="grid text-body text-ink-muted">
            <Facts items={[year, kindLabel(kind)]} className="text-body" />
            <Facts items={[length, record?.rated]} className="text-body" />
          </div>
          {genres.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Genres">
              {genres.map((genre) => (
                <li key={genre} className="rounded-pill bg-control px-3 py-1 text-note">
                  {genre}
                </li>
              ))}
            </ul>
          )}
          {pool && (
            <p className="m-0 text-body tabular-nums">
              <strong>IMDb {pool.rating.toFixed(1)}</strong>{" "}
              <span className="text-ink-muted">from {votes(pool.votes)} votes</span>
            </p>
          )}
          <p className="m-0 text-small">
            <a
              className="inline-flex min-h-12 items-center gap-1"
              href={`https://www.imdb.com/title/${id}/`}
              target="_blank"
              rel="noreferrer"
            >
              Open on IMDb
              <ExternalIcon />
            </a>
          </p>
        </header>

        <section
          className="col-span-full grid max-w-160 gap-3 rounded-card border border-line bg-surface p-4 shadow-card wide:col-span-1 wide:col-start-2 wide:p-5"
          aria-labelledby="verdict-heading"
        >
          <h2 id="verdict-heading" className={SECTION_TITLE}>
            Your verdict
          </h2>
          {verdict}
        </section>

        {record?.plot && (
          <section className="col-span-full grid gap-2 wide:col-span-1 wide:col-start-2" aria-labelledby="plot-heading">
            <h2 id="plot-heading" className={SECTION_TITLE}>
              Plot
            </h2>
            <p className="m-0 max-w-[62ch]">{record.plot}</p>
          </section>
        )}
      </article>

      <RecordSection record={record} query={recordQuery} kind={kind} />
    </>
  );
}

function RecordSection({
  record,
  query,
  kind,
}: {
  record: OmdbRecord | null;
  query: Query<{ record: OmdbRecord | null }>;
  kind: "movie" | "series";
}) {
  if (query.status === "loading") {
    return (
      <div className="mt-8 grid gap-2" aria-busy="true">
        <p className="m-0 text-small text-ink-muted">Loading the details…</p>
        <Skel className="h-4 w-full" />
        <Skel className="h-4 w-7/10" />
      </div>
    );
  }
  if (query.status === "error") {
    const error = query.error;
    const why =
      error instanceof ApiError && error.code === "no_key"
        ? "Details, posters and scores need OMDb’s key (OMDB_API_KEY on the server)."
        : error instanceof ApiError && /limit/i.test(error.message)
          ? "OMDb’s daily limit is spent; the details come back tomorrow."
          : "OMDb didn’t answer.";
    return (
      <p className="mt-8 mb-0 text-small text-ink-muted">
        {why}{" "}
        <Button variant="link" onClick={query.refresh}>
          Try again
        </Button>
      </p>
    );
  }
  if (!record) return <p className="mt-8 mb-0 text-small text-ink-muted">OMDb has no details for this title.</p>;

  const people: [string, string[]][] = [
    [
      kind === "series" ? "Created by" : "Directed by",
      kind === "series" && record.directors.length === 0 ? record.writers : record.directors,
    ],
    ...(kind === "series" && record.directors.length === 0
      ? []
      : ([["Written by", record.writers]] as [string, string[]][])),
    ["Starring", record.actors],
  ];
  return (
    <div className="mt-8 grid gap-4 min-[900px]:mt-10 min-[900px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] min-[900px]:items-start">
      <ScoreSection scores={record.scores} />
      <section className={SECTION_CARD} aria-labelledby="details-heading">
        <h2 id="details-heading" className={SECTION_TITLE}>
          Details
        </h2>
        <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2">
          {people
            .filter(([, names]) => names.length > 0)
            .map(([label, names]) => (
              <Fact key={label} label={label}>
                {names.join(", ")}
              </Fact>
            ))}
          {record.released && <Fact label="Released">{record.released}</Fact>}
          {record.language && <Fact label="Language">{record.language}</Fact>}
          {record.country && <Fact label="Country">{record.country}</Fact>}
          {record.awards && <Fact label="Awards">{record.awards}</Fact>}
        </dl>
      </section>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="m-0 font-semibold">{children}</dd>
    </>
  );
}

function ScoreSection({ scores }: { scores: Scores }) {
  const shown: [string, string, string | null][] = [
    [
      "IMDb",
      scores.imdb ? `${scores.imdb.rating.toFixed(1)}/10` : "none",
      scores.imdb?.votes ? `${votes(scores.imdb.votes)} votes` : null,
    ],
    ["Rotten Tomatoes", scores.rottenTomatoes !== null ? `${scores.rottenTomatoes}%` : "none", null],
    ["Metacritic", scores.metacritic !== null ? `${scores.metacritic}/100` : "none", null],
  ];
  return (
    <section className={SECTION_CARD} aria-labelledby="scores-heading">
      <h2 id="scores-heading" className={SECTION_TITLE}>
        Scores
      </h2>
      <ul className="m-0 grid list-none grid-cols-[repeat(3,minmax(0,1fr))] p-0 tabular-nums">
        {shown.map(([source, value, note]) => (
          <li
            key={source}
            className="flex flex-col gap-0.5 px-2 not-first:border-l not-first:border-line first:pl-0 wide:px-3 wide:first:pl-0"
          >
            <span className="font-display text-heading font-bold wide:text-score">{value}</span>
            <span className="text-small font-semibold">{source}</span>
            {note && <span className="text-note text-ink-muted">{note}</span>}
          </li>
        ))}
      </ul>
      <p className="m-0 text-note text-ink-muted">
        Scores and details from{" "}
        <a href="https://www.omdbapi.com/" target="_blank" rel="noreferrer">
          OMDb
        </a>
        .
      </p>
    </section>
  );
}
