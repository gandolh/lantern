// @vitest-environment jsdom
import type { ListRow, PoolTitle, TitleKind } from "@lantern/shared";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { hrefOf, navigate } from "./route";

const PAGE_SIZE = 3;

const film = (n: number, kind: TitleKind): PoolTitle => ({
  imdbId: `tt${String(n).padStart(7, "0")}`,
  kind,
  imdbType: kind === "movie" ? "movie" : "tvSeries",
  title: `Title ${n}`,
  year: 2020,
  endYear: null,
  runtime: 100,
  genres: ["Drama"],
  rating: 7.5,
  votes: 9000 - n,
});

/** Ratings, all of them good, three rows a page. */
class FakeServer {
  rated: PoolTitle[] = [];
  readonly asked: string[] = [];
  /** Answers with a fault when this says so. */
  failing: (query: string) => boolean = () => false;

  readonly fetch = async (address: string): Promise<Response> => {
    const { pathname, search, searchParams } = new URL(address, "http://lantern.test");
    if (pathname.endsWith("/record")) return Response.json({ record: null });
    if (pathname.includes("/titles/")) {
      const title = this.rated.find(({ imdbId }) => pathname.endsWith(imdbId));
      return Response.json({ title, state: "good", poster: false });
    }
    if (pathname.endsWith("/search")) return Response.json({ results: [] });
    if (searchParams.has("cursor") || !this.asked.includes(search)) this.asked.push(search);
    if (this.failing(search))
      return Response.json({ code: "internal", message: "The server failed." }, { status: 500 });

    const found = this.rated.filter(({ kind }) => !searchParams.has("kind") || kind === searchParams.get("kind"));
    const from = Number(searchParams.get("cursor") ?? 0);
    const rows = found
      .slice(from, from + PAGE_SIZE)
      .map((title): ListRow => ({ title, state: "good", updatedAt: 1, poster: false, inPool: true }));
    return Response.json({
      rows,
      next: from + PAGE_SIZE < found.length ? String(from + PAGE_SIZE) : null,
      counts: { awful: 0, meh: 0, good: this.rated.length, amazing: 0, not_interested: 0, want_to_watch: 0 },
    });
  };
}

const main = () => within(screen.getByRole("main"));
const names = () =>
  main()
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
const titles = (...numbers: number[]) => numbers.map((n) => `Title ${n}`);
const back = () => act(() => window.history.back());

let server: FakeServer;
/** Each scroll the page made, with the rows that were there at that moment. */
let scrolls: { y: number; rows: number }[];

beforeEach(() => {
  server = new FakeServer();
  server.rated = Array.from({ length: 8 }, (_, i) => film(i + 1, i % 2 === 0 ? "movie" : "series"));
  scrolls = [];
  vi.stubGlobal("fetch", server.fetch);
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("scrollTo", (_x: number, y: number) => {
    scrolls.push({ y, rows: names().length });
    vi.stubGlobal("scrollY", y);
  });
  window.history.replaceState(null, "", hrefOf({ page: "ratings" }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Back to a list", () => {
  it("opens the same tab with as many rows, and scrolls once they are there", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("tab", { name: /^Good/ }));
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4, 5, 6)));
    vi.stubGlobal("scrollY", 1234);
    await user.click(main().getByRole("link", { name: "Title 5" }));
    await screen.findByRole("heading", { level: 1, name: "Title 5" });
    expect(window.scrollY).toBe(0);

    back();
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4, 5, 6)));
    expect(screen.getByRole("tab", { name: /^Good/, selected: true })).toBeDefined();
    expect(scrolls.at(-1)).toEqual({ y: 1234, rows: 6 });
    await user.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4, 5, 6, 7, 8)));
  });

  it("starts a new tab and a new kind from their first rows, and the Ratings tab on All at the top", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toHaveLength(6));
    await user.click(await screen.findByRole("tab", { name: /^Good/ }));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3)));
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toHaveLength(6));
    await user.click(screen.getByRole("radio", { name: "Films" }));
    await waitFor(() => expect(names()).toEqual(titles(1, 3, 5)));

    await user.click(main().getByRole("link", { name: "Title 3" }));
    await screen.findByRole("heading", { level: 1, name: "Title 3" });
    act(() => navigate(hrefOf({ page: "ratings" })));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3)));
    expect(screen.getByRole("tab", { name: /^All/, selected: true })).toBeDefined();
    expect(screen.getByRole("radio", { name: "All", checked: true })).toBeDefined();

    // Two entries back is the first visit of Ratings, at the same address.
    act(() => window.history.go(-2));
    await waitFor(() => expect(names()).toEqual(titles(1, 3, 5)));
    expect(screen.getByRole("tab", { name: /^Good/, selected: true })).toBeDefined();
    expect(screen.getByRole("radio", { name: "Films", checked: true })).toBeDefined();
  });

  it("tells two entries of the same tab apart", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toHaveLength(6));
    act(() => navigate(hrefOf({ page: "title", id: "tt0000001" })));
    act(() => navigate(hrefOf({ page: "ratings" })));
    await waitFor(() => expect(names()).toHaveLength(3));

    act(() => window.history.go(-2));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4, 5, 6)));
  });

  it("shows all there is when the list has become shorter", async () => {
    render(<App />);
    await screen.findByRole("link", { name: "Title 1" });
    window.history.replaceState({ pages: 3, y: 900 }, "");
    act(() => navigate(hrefOf({ page: "title", id: "tt0000001" })));
    await screen.findByRole("heading", { level: 1, name: "Title 1" });
    window.history.replaceState(null, "");
    server.rated = server.rated.slice(0, 4);

    back();
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4)));
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    expect(scrolls.at(-1)?.rows).toBe(4);
  });

  it("opens an entry it can't read as a fresh page", async () => {
    render(<App />);
    await screen.findByRole("link", { name: "Title 1" });
    const elsewhere = hrefOf({ page: "title", id: "tt0000001" });
    act(() => navigate(elsewhere));
    for (const state of [null, "old", { tab: "superb", kind: "game", pages: "many", y: "low" }, { pages: -2.5 }]) {
      act(() => navigate(hrefOf({ page: "ratings" })));
      window.history.replaceState(state, "");
      act(() => navigate(elsewhere));
      window.history.replaceState(null, "");
      back();
      await waitFor(() => expect(names()).toEqual(titles(1, 2, 3)));
      expect(screen.getByRole("tab", { name: /^All/, selected: true })).toBeDefined();
      expect(screen.getByRole("radio", { name: "All", checked: true })).toBeDefined();
      expect(window.scrollY).toBe(0);
    }
  });

  it("asks for all the pages again after one of them failed", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(names()).toHaveLength(6));
    vi.stubGlobal("scrollY", 700);
    await user.click(main().getByRole("link", { name: "Title 4" }));
    await screen.findByRole("heading", { level: 1, name: "Title 4" });

    server.failing = (query) => query.includes("cursor=3");
    back();
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn’t load the list.");
    expect(window.scrollY).toBe(0);
    server.failing = () => false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(names()).toEqual(titles(1, 2, 3, 4, 5, 6)));
    expect(scrolls.at(-1)).toEqual({ y: 700, rows: 6 });
  });
});

describe("Back to a search", () => {
  it("keeps the kind while the words change, and gives a tap on the Search tab a fresh start", async () => {
    window.history.replaceState(null, "", hrefOf({ page: "search", query: "dune" }));
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("radio", { name: "Series" }));
    await user.type(screen.getByRole("searchbox"), " two");
    await waitFor(() => expect(window.location.search).toBe("?q=dune+two"));
    expect(screen.getByRole("radio", { name: "Series", checked: true })).toBeDefined();

    act(() => navigate(hrefOf({ page: "search", query: "" })));
    expect(screen.getByRole("radio", { name: "All", checked: true })).toBeDefined();
    back();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Series", checked: true })).toBeDefined());
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("dune two");
  });
});
