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

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const snapshot = () => `${window.location.pathname}${window.location.search}`;

export function navigate(href: string, { replace = false }: { replace?: boolean } = {}): void {
  if (snapshot() === href) return;
  if (replace) window.history.replaceState(null, "", href);
  else {
    window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  }
  for (const listener of listeners) listener();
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
