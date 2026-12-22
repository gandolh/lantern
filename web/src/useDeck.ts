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
  /** Asks for more once this many cards, or fewer, are left. */
  lowWater?: number;
  /** Gets the ids not to deal: the cards held here, and those whose save is still on its way. */
  deal: (held: string[]) => Promise<T[]>;
  save: (item: T, action: DeckAction) => Promise<void>;
  revert: (item: T, action: DeckAction) => Promise<void>;
  leave?: (item: T, action: DeckAction) => void;
  back?: (item: T, action: DeckAction) => void;
  /** The page's own, for a page that can take the deck off the screen and put it back. */
  notUndone?: NotUndone<T>;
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
  /** Empties the deck for another kind of card. Undo keeps its list. */
  reset: () => void;
}

interface Done<T> {
  item: T;
  action: DeckAction;
  /** Ends with the save: true once the server has it. */
  saved: Promise<boolean>;
}

/** What this page took back and the server still has, because the Undo failed. By the card's id. */
export type NotUndone<T> = Map<string, Done<T>>;

const succeeds = (request: Promise<void>): Promise<boolean> =>
  request.then(
    () => true,
    () => false,
  );

export function useDeck<T>(options: DeckOptions<T>): Deck<T> {
  const { idOf, nameOf, lowWater = 0 } = options;
  const [queue, setQueue] = useState<T[]>(() => [...options.first]);
  const [done, setDone] = useState<Done<T>[]>([]);
  const [leaving, setLeaving] = useState<SwipeDirection | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  // The deal on its way. An answer to any other one is from before a reset and is dropped.
  const dealing = useRef<object | null>(null);

  // The last request of each card that has one on its way. A card's next request waits for it.
  const onTheWay = useRef(new Map<string, Promise<boolean>>());

  const [ownNotUndone] = useState<NotUndone<T>>(() => new Map());
  const notUndone = options.notUndone ?? ownNotUndone;

  /** False when the card has a newer request, which then decides what the deck shows. */
  const ended = (id: string, request: Promise<boolean>): boolean => {
    if (onTheWay.current.get(id) !== request) return false;
    onTheWay.current.delete(id);
    return true;
  };

  /** A card is in the list once, with its latest verdict. */
  const remember = (entry: Done<T>) =>
    setDone((all) => [...all.filter((other) => idOf(other.item) !== idOf(entry.item)).slice(-(UNDO_DEPTH - 1)), entry]);

  /** Sends an Undo. One that fails is sent again before the card's next action. */
  const takeBack = async (entry: Done<T>): Promise<boolean> => {
    const undone = await succeeds(options.revert(entry.item, entry.action));
    if (undone) notUndone.delete(idOf(entry.item));
    else notUndone.set(idOf(entry.item), entry);
    return undone;
  };

  const sayNotUndone = (entry: Done<T>) => {
    remember(entry);
    setSaveError(`Couldn’t undo "${nameOf(entry.item)}". Try again.`);
  };

  const dealMore = useEffectEvent(() => {
    if (dealing.current || exhausted || loadError !== null) return;
    const deal = {};
    dealing.current = deal;
    options.deal([...new Set([...queue.map(idOf), ...onTheWay.current.keys()])]).then(
      (items) => {
        if (dealing.current !== deal) return;
        dealing.current = null;
        if (items.length === 0) setExhausted(true);
        setQueue((current) => {
          const held = new Set(current.map(idOf));
          return [...current, ...items.filter((item) => !held.has(idOf(item)))];
        });
      },
      (error: unknown) => {
        if (dealing.current !== deal) return;
        dealing.current = null;
        setLoadError(error instanceof Error ? error.message : String(error));
      },
    );
  });
  useEffect(() => {
    if (queue.length <= lowWater) dealMore();
  }, [queue.length, lowWater, round, exhausted, loadError]);

  const reset = () => {
    dealing.current = null;
    setRound((n) => n + 1);
    setQueue([]);
    setExhausted(false);
    setLoadError(null);
  };

  const current = queue[0];

  const act = (action: DeckAction, direction: SwipeDirection) => {
    if (current === undefined || leaving) return;
    const item = current;
    const id = idOf(item);
    const before = onTheWay.current.get(id);
    const save = async (): Promise<boolean> => {
      const left = notUndone.get(id);
      if (left && !(await takeBack(left))) return false;
      return succeeds(options.save(item, action));
    };
    const saved = before ? before.then(save) : save();
    onTheWay.current.set(id, saved);
    setSaveError(null);
    setLeaving(direction);
    setTimeout(() => {
      setLeaving(null);
      setQueue((all) => all.filter((other) => idOf(other) !== id));
      remember({ item, action, saved });
      options.leave?.(item, action);
    }, LEAVE_MS);
    void saved.then((ok) => {
      if (ok) {
        ended(id, saved);
        return;
      }
      setTimeout(() => {
        if (!ended(id, saved)) return;
        setDone((all) => all.filter((entry) => idOf(entry.item) !== id));
        setQueue((all) => (all.some((other) => idOf(other) === id) ? all : [item, ...all]));
        options.back?.(item, action);
        const left = notUndone.get(id);
        if (left) sayNotUndone(left);
        else setSaveError(`"${nameOf(item)}" didn’t save. Try again.`);
      }, LEAVE_MS);
    });
  };

  const undo = () => {
    const last = done[done.length - 1];
    if (!last || leaving) return;
    const { item, action, saved } = last;
    const id = idOf(item);
    setDone((all) => all.slice(0, -1));
    setQueue((all) => [item, ...all.filter((other) => idOf(other) !== id)]);
    setSaveError(null);
    options.back?.(item, action);
    const undone = saved.then((ok) => {
      const left = ok ? last : notUndone.get(id);
      return left ? takeBack(left) : true;
    });
    onTheWay.current.set(id, undone);
    void undone.then(() => {
      if (!ended(id, undone)) return;
      const left = notUndone.get(id);
      if (left) sayNotUndone(left);
    });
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
    reset,
  };
}
