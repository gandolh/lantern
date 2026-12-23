import { RATINGS, type Suggestion, type TitleState } from "@lantern/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ToggleGroup, ToggleItem } from "./components/ui/ToggleGroup";
import { Facts } from "./Facts";
import { kindLabel } from "./format";
import { BlockIcon, BookmarkIcon, Meter } from "./Icons";
import { cn } from "./lib/cn";
import { Link } from "./Link";
import { Poster } from "./Poster";
import { LEVEL, RATING_BAR, ratingStepClass, STATE_LABELS } from "./StatePicker";
import { Skel } from "./States";
import { saveState } from "./titlesApi";

const COLUMNS =
  "grid grid-cols-2 gap-3 min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-5 wide:gap-4";

const TILE = "relative flex min-w-0 flex-col gap-2 rounded-card border border-line bg-surface p-2 shadow-card";

const CORNER =
  "group absolute top-2 grid size-11 cursor-pointer place-items-center rounded-control bg-transparent text-ink [-webkit-tap-highlight-color:transparent] focus-visible:-outline-offset-2";

const CORNER_FACE =
  "grid size-8 place-items-center rounded-pill bg-page/80 group-hover:bg-page group-data-pressed:bg-ink group-data-pressed:text-page [&_svg]:size-4";

export function SuggestionGrid({
  items,
  busy,
  focused,
  onGone,
}: {
  items: readonly Suggestion[];
  busy: boolean;
  /** The tile that came back by Undo, which takes the focus. */
  focused: string | null;
  onGone: (item: Suggestion, verdict: TitleState) => void;
}) {
  return (
    <ul
      className={cn(COLUMNS, "m-0 list-none p-0 aria-busy:opacity-60")}
      aria-label="Suggested titles"
      aria-busy={busy || undefined}
    >
      {items.map((item) => (
        <Tile key={item.title.imdbId} item={item} focused={item.title.imdbId === focused} onGone={onGone} />
      ))}
    </ul>
  );
}

function Tile({
  item,
  focused,
  onGone,
}: {
  item: Suggestion;
  focused: boolean;
  onGone: (item: Suggestion, verdict: TitleState) => void;
}) {
  const { title } = item;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focused) heading.current?.querySelector("a")?.focus();
  }, [focused]);
  const [chosen, setChosen] = useState<TitleState | null>(null);
  const [failed, setFailed] = useState(false);

  const choose = (next: TitleState | null) => {
    if (next === null || chosen !== null) return;
    setChosen(next);
    setFailed(false);
    saveState(title.imdbId, next).then(
      () => onGone(item, next),
      () => {
        setChosen(null);
        setFailed(true);
      },
    );
  };

  const corner = (choice: "want_to_watch" | "not_interested", icon: ReactNode, side: string) => (
    <ToggleItem value={choice} label={STATE_LABELS[choice]} className={cn(CORNER, side)}>
      <span className={CORNER_FACE}>{icon}</span>
    </ToggleItem>
  );

  return (
    <li className={TILE}>
      <Link to={{ page: "title", id: title.imdbId }} className="block no-underline" tabIndex={-1} aria-hidden="true">
        <Poster imdbId={title.imdbId} title={title.title} has={item.poster} size="thumb" />
      </Link>
      <div className="flex min-w-0 flex-col gap-0.5 px-1">
        <h2 ref={heading} className="m-0 line-clamp-2 font-display text-body leading-card font-semibold text-ink">
          <Link
            to={{ page: "title", id: title.imdbId }}
            className="text-ink no-underline hover:underline hover:underline-offset-3"
          >
            {title.title}
          </Link>
        </h2>
        <Facts items={[title.year === null ? null : String(title.year), kindLabel(title.kind)]} />
        <p className="m-0 line-clamp-2 text-small text-ink-muted">
          Because you liked <Link to={{ page: "title", id: item.because.imdbId }}>{item.because.title}</Link>
        </p>
      </div>
      <ToggleGroup<TitleState>
        label={`Your verdict on ${title.title}`}
        value={chosen}
        onValueChange={choose}
        className="mt-auto"
      >
        <div className={RATING_BAR}>
          {RATINGS.map((rating) => (
            <ToggleItem
              key={rating}
              value={rating}
              label={STATE_LABELS[rating]}
              className={ratingStepClass(rating, "min-h-10 wide:min-h-10")}
            >
              <Meter level={LEVEL[rating]} />
            </ToggleItem>
          ))}
        </div>
        {corner("not_interested", <BlockIcon />, "left-2")}
        {corner("want_to_watch", <BookmarkIcon />, "right-2")}
      </ToggleGroup>
      {failed && (
        <p className="m-0 px-1 text-small text-danger" role="alert">
          That didn’t save. Try again.
        </p>
      )}
    </li>
  );
}

export function GridLoading() {
  return (
    <div className="grid gap-3" aria-busy="true">
      <p className="m-0 text-small text-ink-muted">Loading…</p>
      <div className={COLUMNS}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className={cn(TILE, "border-transparent")}>
            <Skel className="aspect-2/3 w-full rounded-xs" />
            <Skel className="mx-1 h-4 w-4/5" />
            <Skel className="mx-1 h-3 w-1/2" />
            <Skel className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
