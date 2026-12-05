import type { Card, OmdbRecord } from "@lantern/shared";
import type { ReactNode } from "react";
import { Facts } from "./Facts";
import { kindLabel, runtime, votes, years } from "./format";
import { cn } from "./lib/cn";
import { Link } from "./Link";
import { Poster } from "./Poster";

export function Key({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "hidden h-4.5 min-w-4.5 place-items-center rounded-[4px] border border-outline px-1 text-note text-ink-muted wide:inline-grid",
        className,
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

export function CardFace({
  card,
  record,
  note,
}: {
  card: Card;
  record: OmdbRecord | null | "error" | undefined;
  note?: ReactNode;
}) {
  const { title } = card;
  const kept = record && record !== "error" ? record : null;
  return (
    <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-4 p-3 max-[399px]:grid-cols-[112px_minmax(0,1fr)] max-[399px]:gap-3 max-[359px]:grid-cols-[96px_minmax(0,1fr)] wide:grid-cols-[220px_minmax(0,1fr)] wide:gap-6 wide:p-5">
      <Poster
        key={`${card.poster || kept?.hasPoster}`}
        imdbId={title.imdbId}
        title={title.title}
        has={card.poster || (kept?.hasPoster ?? false)}
        size="normal"
        className="pointer-events-none"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="m-0 font-display text-card-title wide:text-page-title">
          <Link className="text-ink no-underline" to={{ page: "title", id: title.imdbId }}>
            {title.title}
          </Link>
        </h2>
        <Facts items={[years(title), kindLabel(title.kind), runtime(title.runtime)]} />
        {title.genres.length > 0 && <p className="m-0 text-small text-ink-muted">{title.genres.join(", ")}</p>}
        <p className="m-0 text-small tabular-nums">
          IMDb <span className="font-semibold">{title.rating.toFixed(1)}</span>{" "}
          <span className="text-ink-muted">({votes(title.votes)} votes)</span>
        </p>
        {note && <p className="m-0 text-small">{note}</p>}
        {kept?.plot && <p className="m-0 mt-2 line-clamp-7 text-body">{kept.plot}</p>}
        {record === undefined && <p className="m-0 mt-2 line-clamp-7 text-body text-ink-muted">Loading the plot…</p>}
      </div>
    </div>
  );
}
