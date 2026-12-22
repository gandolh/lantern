import { useMemo, useSyncExternalStore, type MouseEvent } from "react";
import { appBase } from "./base";

export type Route =
  | { page: "suggestions"; kind?: "movie" | "series" }
  | { page: "rate" }
  | { page: "watchlist" }
  | { page: "ratings" }
  | { page: "search"; query: string }
  | { page: "title"; id: string }
  | { page: "account" }
  | { page: "login" }
  | { page: "not-found" };

export type Page = Route["page"];

export function routeOf(pathname: string, search: string, base: string = appBase()): Route {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : pathname === base.slice(0, -1) ? "" : null;
  if (rest === null) return { page: "not-found" };
  const parts = rest.split("/").filter((part) => part !== "");
  if (parts.length === 0) return { page: "suggestions" };
  const [first, second] = parts;
  if (parts.length === 1) {
    switch (first) {
      case "rate":
      case "watchlist":
      case "ratings":
      case "account":
      case "login":
        return { page: first };
      case "films":
        return { page: "suggestions", kind: "movie" };
      case "series":
        return { page: "suggestions", kind: "series" };
      case "search":
        return { page: "search", query: new URLSearchParams(search).get("q") ?? "" };
      default:
        break;
    }
  }
  if (parts.length === 2 && first === "title" && second !== undefined && /^tt\d{7,10}$/.test(second)) {
    return { page: "title", id: second };
  }
  return { page: "not-found" };
}

export function hrefOf(route: Route, base: string = appBase()): string {
  switch (route.page) {
    case "suggestions":
      return route.kind === undefined ? base : `${base}${route.kind === "movie" ? "films" : "series"}`;
    case "not-found":
      return base;
    case "search":
      return route.query === "" ? `${base}search` : `${base}search?${new URLSearchParams({ q: route.query })}`;
    case "title":
      return `${base}title/${route.id}`;
    default:
      return `${base}${route.page}`;
  }
}

const listeners = new Set<() => void>();

const announce = () => {
  for (const listener of listeners) listener();
};

export function subscribe(listener: () => void): () => void {
  listen();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => `${window.location.pathname}${window.location.search}`;

/** What the history entry remembers of its page: small values, never titles or ratings. `y` is the scroll position. */
export function entryNow(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null ? { ...state } : {};
}

export function remember(name: string, value: string | number | undefined): void {
  place = null;
  window.history.replaceState({ ...entryNow(), y: window.scrollY, [name]: value }, "");
  announce();
}

// Goes up when another entry comes on screen. Two entries can have the same address.
let visit = 0;
export const visitNow = () => visit;

// Where the page has to scroll to once it is drawn. Until then the entry keeps its position.
let place: number | null = null;
let lists = 0;

/** For a page that calls `goToPlace` itself, when its rows are there. The others are scrolled on the next frame. */
export function holdPlace(): () => void {
  lists += 1;
  return () => {
    lists -= 1;
  };
}

export function goToPlace(): void {
  if (place === null) return;
  window.scrollTo(0, place);
  place = null;
}

const goToPlaceSoon = () => requestAnimationFrame(() => lists === 0 && goToPlace());

function keepPlace(): void {
  if (place === null) window.history.replaceState({ ...entryNow(), y: window.scrollY }, "");
}

const SCROLL_REST_MS = 100;

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  window.history.scrollRestoration = "manual";

  let resting: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    "scroll",
    () => {
      clearTimeout(resting);
      resting = setTimeout(keepPlace, SCROLL_REST_MS);
    },
    { passive: true },
  );

  const { y } = entryNow();
  if (typeof y === "number") {
    place = y;
    goToPlaceSoon();
  }
  window.addEventListener("popstate", () => {
    const { y: left } = entryNow();
    place = typeof left === "number" ? left : 0;
    visit += 1;
    announce();
    goToPlaceSoon();
  });
}

export function navigate(href: string, { replace = false }: { replace?: boolean } = {}): void {
  if (snapshot() === href) return;
  if (replace) {
    place = null;
    const samePage = new URL(href, window.location.href).pathname === window.location.pathname;
    window.history.replaceState(samePage ? window.history.state : null, "", href);
  } else {
    keepPlace();
    place = null;
    visit += 1;
    window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  }
  announce();
}

export function useRoute(): Route {
  const address = useSyncExternalStore(subscribe, snapshot, () => "/");
  return useMemo(() => {
    const url = new URL(address, "http://page.invalid");
    return routeOf(url.pathname, url.search);
  }, [address]);
}

export function followLink(event: MouseEvent<HTMLAnchorElement>): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const href = event.currentTarget.getAttribute("href");
  if (href === null || event.currentTarget.target === "_blank") return;
  event.preventDefault();
  navigate(href);
}
