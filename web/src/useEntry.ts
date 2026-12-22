import type { TitleKind } from "@lantern/shared";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { entryNow, goToPlace, holdPlace, remember, subscribe, visitNow } from "./route";

/**
 * One small value that the history entry remembers. Back and Forward bring it back, and a new page starts without it.
 * `read` makes sense of what it finds: nothing, or a value from an older version of the page.
 */
export function useEntry<T extends string | number | undefined>(
  name: string,
  read: (value: unknown) => T,
): [T, (value: T) => void] {
  const value = useSyncExternalStore(subscribe, () => read(entryNow()[name]));
  return [value, (next) => remember(name, next)];
}

const asKind = (value: unknown): TitleKind | undefined => (value === "movie" || value === "series" ? value : undefined);

export const useKind = () => useEntry("kind", asKind);

export const useVisit = () => useSyncExternalStore(subscribe, visitNow);

/** Scrolls to where the entry was left, once the page's rows are drawn. */
export function useScrollBack(drawn: boolean): void {
  const visit = useVisit();
  useLayoutEffect(holdPlace, []);
  useLayoutEffect(() => {
    if (drawn) goToPlace();
  }, [drawn, visit]);
}
