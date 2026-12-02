import { RATINGS, type OmdbRecord, type Suggestion } from "@lantern/shared";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { Button } from "./components/ui/Button";
import { CardFace, Key } from "./CardFace";
import { BlockIcon, BookmarkIcon, Meter, UndoIcon } from "./Icons";
import { Link } from "./Link";
import { iconButtonClass, LEVEL, RATING_BAR, ratingStepClass, STATE_LABELS } from "./StatePicker";
import { ErrorLine, Loading } from "./States";
import { SwipeCard } from "./SwipeCard";
import { getRecord, saveState } from "./titlesApi";
import { useDeck, type DeckAction } from "./useDeck";

const LABELS = { right: "Want to watch", left: "Not interested", up: "Skip" };

const idOf = (item: Suggestion) => item.title.imdbId;
const nameOf = (item: Suggestion) => item.title.title;
const save = (item: Suggestion, action: DeckAction) =>
  action.kind === "skip" ? Promise.resolve() : saveState(idOf(item), action.state);
const revert = (item: Suggestion, action: DeckAction) =>
  action.kind === "skip" ? Promise.resolve() : saveState(idOf(item), null);

export function SuggestionDeck({
  first,
  kinds,
  deal,
  onLeave,
  onBack,
}: {
  first: readonly Suggestion[];
  kinds: ReactNode;
  deal: () => Promise<Suggestion[]>;
  onLeave: (item: Suggestion, action: DeckAction) => void;
  onBack: (item: Suggestion, action: DeckAction) => void;
}) {
  const deck = useDeck({ first, idOf, nameOf, deal, save, revert, leave: onLeave, back: onBack });
  const [records, setRecords] = useState<Record<string, OmdbRecord | null | "error">>({});
  const asked = useRef(new Set<string>());
  const { current, next } = deck;

  const askRecord = useEffectEvent((item: Suggestion | undefined) => {
    if (!item || asked.current.has(idOf(item))) return;
    const id = idOf(item);
    asked.current.add(id);
    getRecord(id).then(
      ({ record }) => setRecords((all) => ({ ...all, [id]: record })),
      () => setRecords((all) => ({ ...all, [id]: "error" })),
    );
  });
  useEffect(() => {
    askRecord(current);
    askRecord(next);
  }, [current, next]);

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3">
        {kinds}
        <Button onClick={deck.undo} disabled={!deck.canUndo || deck.leaving !== null} aria-keyshortcuts="Z">
          <UndoIcon />
          Undo
          <Key className="ml-1">Z</Key>
        </Button>
      </div>

      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
        {deck.loadError !== null && (
          <div className="grid justify-items-start gap-2 rounded-card bg-surface p-4 shadow-card">
            <ErrorLine>Couldn’t load suggestions. {deck.loadError}</ErrorLine>
            <Button onClick={deck.retry}>Try again</Button>
          </div>
        )}

        {current ? (
          <>
            <div className="relative pb-2.5">
              {next && (
                <div
                  className="pointer-events-none absolute inset-0 z-0 [transform:translateY(10px)_scale(0.96)] rounded-card border border-line bg-surface opacity-60"
                  aria-hidden="true"
                />
              )}
              <SwipeCard key={idOf(current)} labels={LABELS} onSwipe={deck.swipe} leaving={deck.leaving}>
                <CardFace
                  card={{ ...current, record: null }}
                  record={records[idOf(current)]}
                  note={
                    <>
                      Because you liked{" "}
                      <Link to={{ page: "title", id: current.because.imdbId }}>{current.because.title}</Link>
                    </>
                  }
                />
              </SwipeCard>
            </div>

            {deck.saveError && <ErrorLine>{deck.saveError}</ErrorLine>}

            <div
              className="sticky bottom-[calc(var(--height-tab)+env(safe-area-inset-bottom)+4px)] z-1 grid gap-2 bg-page pt-2 wide:static wide:pt-0"
              role="group"
              aria-label={`Your verdict on ${nameOf(current)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-small text-ink-muted">Seen it? Rate it.</p>
                <div className="-my-2 -mr-2 flex gap-1 wide:my-0 wide:mr-0">
                  <button
                    type="button"
                    className={iconButtonClass()}
                    onClick={() => deck.swipe("left")}
                    aria-label={STATE_LABELS.not_interested}
                    title={STATE_LABELS.not_interested}
                    aria-keyshortcuts="ArrowLeft"
                  >
                    <BlockIcon />
                  </button>
                  <button
                    type="button"
                    className={iconButtonClass()}
                    onClick={() => deck.swipe("right")}
                    aria-label={STATE_LABELS.want_to_watch}
                    title={STATE_LABELS.want_to_watch}
                    aria-keyshortcuts="ArrowRight"
                  >
                    <BookmarkIcon />
                  </button>
                </div>
              </div>
              <div className={RATING_BAR}>
                {RATINGS.map((rating, i) => (
                  <button
                    key={rating}
                    type="button"
                    className={ratingStepClass(rating)}
                    onClick={() => deck.rate(rating)}
                    aria-keyshortcuts={String(i + 1)}
                  >
                    <Key className="absolute top-1.5 right-1.5">{String(i + 1)}</Key>
                    <Meter level={LEVEL[rating]} />
                    <span>{STATE_LABELS[rating]}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : deck.exhausted ? (
          <p className="m-0 text-small text-ink-muted">Nothing left to suggest from what you rated. Rate a few more.</p>
        ) : (
          deck.loadError === null && <Loading />
        )}
      </div>
    </>
  );
}
