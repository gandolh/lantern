import { RATINGS, type Card, type TitleKind } from "@lantern/shared";
import { useEffect, useState } from "react";
import { Button } from "./components/ui/Button";
import { CardFace, Key } from "./CardFace";
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, Meter, UndoIcon } from "./Icons";
import { ErrorLine, Skel } from "./States";
import { cn } from "./lib/cn";
import { EMPTY_BOX, PAGE_TITLE } from "./looks";
import { Link } from "./Link";
import { actionButtonClass, LEVEL, RATING_BAR, ratingStepClass, STATE_LABELS } from "./StatePicker";
import { SwipeCard } from "./SwipeCard";
import { dealCards, saveSkip, saveState } from "./titlesApi";
import { KindFilter } from "./KindFilter";
import { useDeck, type DeckAction } from "./useDeck";
import { useRecords } from "./useRecords";

const LABELS = { right: "Want to watch", left: "Not interested", up: "Skip" };
const NO_CARDS: readonly Card[] = [];
const LOW_WATER = 2;

const idOf = (card: Card) => card.title.imdbId;
const nameOf = (card: Card) => card.title.title;
const save = (card: Card, action: DeckAction) =>
  action.kind === "skip" ? saveSkip(idOf(card), true) : saveState(idOf(card), action.state);
const revert = (card: Card, action: DeckAction) =>
  action.kind === "skip" ? saveSkip(idOf(card), false) : saveState(idOf(card), null);

export function RatePage() {
  const [kind, setKind] = useState<TitleKind | undefined>(undefined);
  const deal = (held: string[]) => dealCards(kind, held).then(({ cards }) => cards);
  const deck = useDeck({ first: NO_CARDS, idOf, nameOf, lowWater: LOW_WATER, deal, save, revert });
  const { current, next } = deck;
  const record = useRecords(current, next);

  useEffect(() => {
    document.title = "Rate · Lantern";
  }, []);

  const chooseKind = (value: TitleKind | undefined) => {
    if (value === kind) return;
    setKind(value);
    deck.reset();
  };

  return (
    <section className="mx-auto flex max-w-[760px] flex-col gap-4 max-wide:min-h-[calc(100dvh-144px-env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-3">
        <h1 className={PAGE_TITLE}>Rate</h1>
        <Button onClick={deck.undo} disabled={!deck.canUndo || deck.leaving !== null} aria-keyshortcuts="Z">
          <UndoIcon />
          Undo
          <Key className="ml-1">Z</Key>
        </Button>
      </div>
      <div>
        <KindFilter kind={kind} onChange={chooseKind} />
      </div>

      {deck.loadError !== null && (
        <div className="grid justify-items-start gap-2 rounded-card bg-surface p-4 shadow-card">
          <ErrorLine>Couldn’t deal cards. {deck.loadError}</ErrorLine>
          <Button onClick={deck.retry}>Try again</Button>
        </div>
      )}

      {current ? (
        <>
          <div className="relative mt-2 pb-2.5">
            {next && (
              <div
                className="pointer-events-none absolute inset-0 z-0 [transform:translateY(10px)_scale(0.96)] rounded-card border border-line bg-surface opacity-60"
                aria-hidden="true"
              />
            )}
            <SwipeCard key={idOf(current)} labels={LABELS} onSwipe={deck.swipe} leaving={deck.leaving}>
              <CardFace card={current} record={record} />
            </SwipeCard>
          </div>

          {deck.saveError && <ErrorLine>{deck.saveError}</ErrorLine>}

          <p className="m-auto mt-0 mb-0 max-w-[52ch] text-center text-small text-ink-muted">
            Seen it? Rate it. Not seen it? Swipe right to save it, left if it’s not for you
            <span className="[@media(max-height:45em)]:hidden">, up to skip</span>.
          </p>

          <div
            className="sticky bottom-[calc(var(--height-tab)+env(safe-area-inset-bottom)+4px)] z-1 mt-auto grid gap-2 bg-page pt-2 wide:static wide:pt-0"
            role="group"
            aria-label={`Your verdict on ${nameOf(current)}`}
          >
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
            <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
              <button
                type="button"
                className={actionButtonClass(ACTION)}
                onClick={() => deck.swipe("left")}
                aria-keyshortcuts="ArrowLeft"
              >
                <ArrowLeftIcon />
                <span>Not interested</span>
              </button>
              <button
                type="button"
                className={actionButtonClass(ACTION)}
                onClick={() => deck.swipe("up")}
                aria-keyshortcuts="ArrowUp"
              >
                <ArrowUpIcon />
                <span>Skip</span>
              </button>
              <button
                type="button"
                className={actionButtonClass(cn(ACTION, "max-[479px]:flex-col-reverse"))}
                onClick={() => deck.swipe("right")}
                aria-keyshortcuts="ArrowRight"
              >
                <span>Want to watch</span>
                <ArrowRightIcon />
              </button>
            </div>
          </div>
        </>
      ) : deck.exhausted ? (
        <div className={EMPTY_BOX}>
          <p className="m-0 mb-2">
            No more cards{kind ? ` for ${kind === "movie" ? "films" : "series"}` : ""}: every title in Lantern’s list
            has a verdict or was skipped.
          </p>
          <p className="m-0 text-small text-ink-muted">
            <Link to={{ page: "search", query: "" }}>Search for a title</Link> instead, or run the title import again
            for newer ones.
          </p>
        </div>
      ) : (
        deck.loadError === null && (
          <div className="grid gap-3" aria-busy="true">
            <p className="m-0 text-small text-ink-muted">Dealing…</p>
            <Skel className="h-30 w-full" />
          </div>
        )
      )}
    </section>
  );
}

const ACTION =
  "px-2 max-[479px]:h-14 max-[479px]:min-h-14 max-[479px]:flex-col max-[479px]:gap-0.5 max-[479px]:p-1 max-[479px]:text-note";
