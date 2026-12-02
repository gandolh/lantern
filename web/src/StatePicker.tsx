import { RATINGS, type Rating, type TitleState } from "@lantern/shared";
import { useState, type ReactNode } from "react";
import { ToggleGroup, ToggleItem } from "./components/ui/ToggleGroup";
import { BlockIcon, BookmarkIcon, Meter } from "./Icons";
import { cn } from "./lib/cn";
import { saveState } from "./titlesApi";

export const STATE_LABELS: Record<TitleState, string> = {
  awful: "Awful",
  meh: "Meh",
  good: "Good",
  amazing: "Amazing",
  not_interested: "Not interested",
  want_to_watch: "Want to watch",
};

export const LEVEL = { awful: 1, meh: 2, good: 3, amazing: 4 } as const;

const STEP: Record<Rating, string> = {
  awful: "[--on-rc:var(--color-on-awful)] [--rc:var(--color-awful)]",
  meh: "[--on-rc:var(--color-on-meh)] [--rc:var(--color-meh)]",
  good: "[--on-rc:var(--color-on-good)] [--rc:var(--color-good)]",
  amazing: "[--on-rc:var(--color-on-amazing)] [--rc:var(--color-amazing)]",
};

export function ratingStepClass(rating: Rating, extra?: string): string {
  return cn(
    STEP[rating],
    "relative flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0 bg-(--tint) p-1 text-small font-semibold text-ink [--tint-active:color-mix(in_srgb,var(--rc)_14%,var(--color-control-raised))] [--tint-hover:color-mix(in_srgb,var(--rc)_14%,var(--color-control-hover))] [--tint:color-mix(in_srgb,var(--rc)_14%,var(--color-control))] [-webkit-tap-highlight-color:transparent] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-(--rc) after:content-[''] hover:not-data-pressed:bg-(--tint-hover) focus-visible:-outline-offset-3 active:not-data-pressed:bg-(--tint-active) data-pressed:bg-(--rc) data-pressed:text-(--on-rc) data-pressed:focus-visible:outline-(--on-rc) wide:min-h-13 wide:gap-0.5 [&_svg]:text-(--rc) data-pressed:[&_svg]:text-(--on-rc)",
    extra,
  );
}

export const RATING_BAR =
  "grid grid-cols-[repeat(4,minmax(0,1fr))] overflow-hidden rounded-control bg-control shadow-[inset_0_0_0_1px_var(--color-line)] [&>*+*]:shadow-[inset_1px_0_0_var(--color-line)]";

export function actionButtonClass(extra?: string): string {
  return cn(
    "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-control px-4 text-small font-semibold whitespace-nowrap text-ink [-webkit-tap-highlight-color:transparent] hover:not-data-pressed:bg-control-hover active:not-data-pressed:bg-control-raised data-pressed:bg-ink data-pressed:text-page data-pressed:hover:opacity-90 wide:min-h-10",
    extra,
  );
}

export function iconButtonClass(extra?: string): string {
  return cn(
    "inline-flex size-10 cursor-pointer items-center justify-center rounded-control bg-transparent text-ink-muted [-webkit-tap-highlight-color:transparent] hover:not-data-pressed:bg-control-hover hover:not-data-pressed:text-ink active:not-data-pressed:bg-control-raised data-pressed:bg-ink data-pressed:text-page data-pressed:hover:opacity-90 wide:size-9 [&_svg]:size-4",
    extra,
  );
}

export function StatePicker({
  imdbId,
  state: initial,
  onChange,
  title,
}: {
  imdbId: string;
  state: TitleState | null;
  onChange?: (state: TitleState | null) => void;
  title: string;
}) {
  const [state, setState] = useState<TitleState | null>(initial);
  const [failed, setFailed] = useState(false);

  const choose = (next: TitleState | null) => {
    const before = state;
    setState(next);
    setFailed(false);
    saveState(imdbId, next).then(
      () => onChange?.(next),
      () => {
        setState(before);
        setFailed(true);
      },
    );
  };

  const action = (choice: "want_to_watch" | "not_interested", icon: ReactNode) => (
    <ToggleItem key={choice} value={choice} className={iconButtonClass()} label={STATE_LABELS[choice]}>
      {icon}
    </ToggleItem>
  );

  return (
    <ToggleGroup<TitleState>
      label={`Your verdict on ${title}`}
      value={state}
      onValueChange={choose}
      className="grid gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-small text-ink-muted">Seen it? Rate it.</p>
        <div className="-my-2 -mr-2 flex gap-1 wide:my-0 wide:mr-0">
          {action("want_to_watch", <BookmarkIcon />)}
          {action("not_interested", <BlockIcon />)}
        </div>
      </div>
      <div className={RATING_BAR}>
        {RATINGS.map((rating) => (
          <ToggleItem key={rating} value={rating} className={ratingStepClass(rating)}>
            <Meter level={LEVEL[rating]} />
            <span>{STATE_LABELS[rating]}</span>
          </ToggleItem>
        ))}
      </div>
      {failed && (
        <p className="m-0 text-small text-danger" role="alert">
          That didn’t save. Try again.
        </p>
      )}
    </ToggleGroup>
  );
}
