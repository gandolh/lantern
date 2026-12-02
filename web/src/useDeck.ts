import type { TitleState } from "@lantern/shared";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { pageOwnsKey } from "./keys";
import type { SwipeDirection } from "./SwipeCard";

export type DeckAction = { kind: "state"; state: TitleState } | { kind: "skip" };

const SWIPES: Record<SwipeDirection, DeckAction> = {
  right: { kind: "state", state: "want_to_watch" },
  left: { kind: "state", state: "not_interested" },
  up: { kind: "skip" },
};

const RATING_KEYS: Partial<Record<string, TitleState>> = { "1": "awful", "2": "meh", "3": "good", "4": "amazing" };

const LEAVE_MS = 180;
const UNDO_DEPTH = 20;

export interface DeckOptions<T> {
  first: readonly T[];
  idOf: (item: T) => string;
  nameOf: (item: T) => string;
  deal: () => Promise<T[]>;
  save: (item: T, action: DeckAction) => Promise<void>;
  revert: (item: T, action: DeckAction) => Promise<void>;
  leave?: (item: T, action: DeckAction) => void;
  back?: (item: T, action: DeckAction) => void;
}

export interface Deck<T> {
  current: T | undefined;
  next: T | undefined;
  leaving: SwipeDirection | null;
  canUndo: boolean;
  exhausted: boolean;
  loadError: string | null;
  saveError: string | null;
  swipe: (direction: SwipeDirection) => void;
  rate: (state: TitleState) => void;
  undo: () => void;
  retry: () => void;
}

interface Done<T> {
  item: T;
  action: DeckAction;
}

export function useDeck<T>(options: DeckOptions<T>): Deck<T> {
  const { idOf, nameOf } = options;
  const [queue, setQueue] = useState<T[]>(() => [...options.first]);
  const [done, setDone] = useState<Done<T>[]>([]);
  const [leaving, setLeaving] = useState<SwipeDirection | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fetching = useRef(false);

  const dealMore = useEffectEvent(() => {
    if (fetching.current || exhausted || loadError !== null) return;
    fetching.current = true;
    options.deal().then(
      (items) => {
        fetching.current = false;
        if (items.length === 0) setExhausted(true);
        setQueue((current) => {
          const held = new Set(current.map(idOf));
          return [...current, ...items.filter((item) => !held.has(idOf(item)))];
        });
      },
      (error: unknown) => {
        fetching.current = false;
        setLoadError(error instanceof Error ? error.message : String(error));
      },
    );
  });
  useEffect(() => {
    if (queue.length === 0) dealMore();
  }, [queue.length, exhausted, loadError]);

  const current = queue[0];

  const act = (action: DeckAction, direction: SwipeDirection) => {
    if (current === undefined || leaving) return;
    const item = current;
    const id = idOf(item);
    setSaveError(null);
    setLeaving(direction);
    setTimeout(() => {
      setLeaving(null);
      setQueue((all) => all.filter((other) => idOf(other) !== id));
      setDone((all) => [...all.slice(-(UNDO_DEPTH - 1)), { item, action }]);
      options.leave?.(item, action);
    }, LEAVE_MS);
    options.save(item, action).catch(() => {
      setTimeout(() => {
        setDone((all) => all.filter((entry) => idOf(entry.item) !== id));
        setQueue((all) => (all.some((other) => idOf(other) === id) ? all : [item, ...all]));
        options.back?.(item, action);
        setSaveError(`"${nameOf(item)}" didn’t save. Try again.`);
      }, LEAVE_MS);
    });
  };

  const undo = () => {
    const last = done[done.length - 1];
    if (!last || leaving) return;
    const id = idOf(last.item);
    setDone((all) => all.slice(0, -1));
    setQueue((all) => [last.item, ...all.filter((other) => idOf(other) !== id)]);
    setSaveError(null);
    options.back?.(last.item, last.action);
    options
      .revert(last.item, last.action)
      .catch(() => setSaveError(`Couldn’t undo "${nameOf(last.item)}". Try again.`));
  };

  const rate = (state: TitleState) =>
    act({ kind: "state", state }, state === "awful" || state === "meh" ? "left" : "right");
  const swipe = (direction: SwipeDirection) => act(SWIPES[direction], direction);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!(event.target instanceof Element) || !pageOwnsKey(event.target)) return;
    const rating = RATING_KEYS[event.key];
    if (rating) rate(rating);
    else if (event.key === "ArrowRight") swipe("right");
    else if (event.key === "ArrowLeft") swipe("left");
    else if (event.key === "ArrowUp") swipe("up");
    else if (event.key === "z" || event.key === "Z") undo();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return {
    current,
    next: queue[1],
    leaving,
    canUndo: done.length > 0,
    exhausted,
    loadError,
    saveError,
    swipe,
    rate,
    undo,
    retry: () => setLoadError(null),
  };
}
