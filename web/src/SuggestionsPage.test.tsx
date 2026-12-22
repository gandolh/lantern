// @vitest-environment jsdom
import type { Suggestion, TitleState } from "@lantern/shared";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SuggestionsPage } from "./SuggestionsPage";

const idOf = (n: number) => `tt${String(n).padStart(7, "0")}`;

const suggestion = (n: number): Suggestion => ({
  title: {
    imdbId: idOf(n),
    kind: "movie",
    imdbType: "movie",
    title: `Film ${n}`,
    year: 2020,
    endYear: null,
    runtime: 100,
    genres: ["Drama"],
    rating: 7.5,
    votes: 1000,
  },
  poster: false,
  because: { imdbId: "tt0099999", title: "Quiet Tide" },
});

/** A server with this many titles to suggest: the best thirty without a state and not in `exclude`. */
class FakeServer {
  readonly states = new Map<string, TitleState>();
  failing = false;
  /** This many of the next Undos get no answer. */
  lostUndos = 0;
  private readonly count: number;

  constructor(count: number) {
    this.count = count;
  }

  readonly fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const { pathname, searchParams } = new URL(url, "http://lantern.test");
    if (this.failing) return Response.json({ code: "internal", message: "The server failed." }, { status: 500 });
    if (pathname.endsWith("/record")) return Response.json({ record: null });
    if (pathname.endsWith("/suggestions")) {
      const exclude = searchParams.get("exclude")?.split(",") ?? [];
      if (exclude.length > 200) return Response.json({ code: "invalid_request", message: "too many" }, { status: 400 });
      const suggestions = Array.from({ length: this.count }, (_, i) => suggestion(i + 1))
        .filter(({ title }) => !this.states.has(title.imdbId) && !exclude.includes(title.imdbId))
        .slice(0, 30);
      return Response.json({ suggestions, rated: 6, liked: 3 });
    }
    const id = pathname.split("/").at(-2) ?? "";
    if (init.method === "DELETE") {
      if (this.lostUndos > 0) {
        this.lostUndos -= 1;
        throw new TypeError("Failed to fetch");
      }
      return Response.json({ cleared: this.states.delete(id) });
    }
    const { state } = JSON.parse(init.body as string) as { state: TitleState };
    this.states.set(id, state);
    return Response.json({ imdbId: id, state, updatedAt: 1 });
  };
}

const NOTHING_LEFT = "Nothing left to suggest from what you rated. Rate a few more.";

let server: FakeServer;
function open(view: "deck" | "grid", count: number) {
  localStorage.setItem("lantern.suggestions.view", view);
  server = new FakeServer(count);
  vi.stubGlobal("fetch", server.fetch);
  render(<SuggestionsPage />);
}

beforeEach(() => {
  // The deck holds a card for a moment while it leaves; the tests jump over that.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const showing = (n: number) => screen.findByRole("heading", { level: 2, name: `Film ${n}` });

async function press(key: string) {
  // The deck listens for keys only after its effects have run.
  await act(() => vi.advanceTimersByTimeAsync(0));
  fireEvent.keyDown(document.body, { key });
  await act(() => vi.advanceTimersByTimeAsync(200));
}

/** Skips these cards, which the server sent in one answer. */
async function skip(from: number, to: number) {
  await showing(from);
  for (let n = from; n <= to; n++) await press("ArrowUp");
}

describe("the deck, once its thirty titles are skipped", { timeout: 30_000 }, () => {
  it("goes on with the next ones, and says nothing is left when the server has no more", async () => {
    open("deck", 45);
    await skip(1, 30);
    await showing(31);
    expect(screen.queryByText(NOTHING_LEFT)).toBeNull();

    await skip(31, 45);
    expect(await screen.findByText(NOTHING_LEFT)).toBeDefined();
    expect(server.states.size).toBe(0);

    await press("z");
    await showing(45);
  });

  it("keeps a title whose skip was undone, after a look at the grid too", async () => {
    open("deck", 3);
    await skip(1, 2);
    await showing(3);
    await press("z");
    await showing(2);
    fireEvent.click(screen.getByRole("radio", { name: "Grid" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Deck" }));
    expect(await showing(2)).toBeDefined();
  });

  it("names the newest 200 skips, so the oldest ones come round again", { timeout: 60_000 }, async () => {
    open("deck", 230);
    for (let from = 1; from < 210; from += 30) await skip(from, from + 29);
    // The server ranks 1 to 10, no longer named, above 211 to 230.
    await skip(1, 10);
    await skip(211, 230);
    await showing(11);
    expect(screen.queryByText(NOTHING_LEFT)).toBeNull();
  });
});

describe("a rating in the deck whose Undo failed", { timeout: 30_000 }, () => {
  const NOT_UNDONE = 'Couldn’t undo "Film 1". Try again.';

  async function rateAndLoseUndos(lost: number) {
    open("deck", 5);
    await showing(1);
    await press("3");
    await showing(2);
    expect([...server.states]).toEqual([[idOf(1), "good"]]);
    server.lostUndos = lost;
    await press("z");
    await showing(1);
    expect((await screen.findByRole("alert")).textContent).toBe(NOT_UNDONE);
  }

  it("is taken back before a skip", async () => {
    await rateAndLoseUndos(1);
    await press("ArrowUp");
    await showing(2);
    expect(server.states.size).toBe(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gives way to the next verdict", async () => {
    await rateAndLoseUndos(1);
    await press("1");
    await showing(2);
    expect([...server.states]).toEqual([[idOf(1), "awful"]]);
  });

  it("says so again when a skip can't take it back, and the next skip does", async () => {
    await rateAndLoseUndos(2);
    await press("ArrowUp");
    await act(() => vi.advanceTimersByTimeAsync(200));
    await showing(1);
    expect(screen.getByRole("alert").textContent).toBe(NOT_UNDONE);
    expect(server.states.size).toBe(1);

    await press("ArrowUp");
    await showing(2);
    expect(server.states.size).toBe(0);
  });

  it("is still taken back after a look at the grid", async () => {
    await rateAndLoseUndos(1);
    fireEvent.click(screen.getByRole("radio", { name: "Grid" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Deck" }));
    await showing(1);
    await press("ArrowUp");
    await showing(2);
    expect(server.states.size).toBe(0);
  });
});

describe("the grid, once its thirty tiles have a verdict", { timeout: 30_000 }, () => {
  const tiles = () => within(screen.getByRole("list", { name: "Suggested titles" })).getAllByRole("listitem");

  async function refuseAll() {
    for (const button of screen.getAllByRole("button", { name: "Not interested" })) fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole("heading", { level: 2, name: /^Film/ })).toBeNull());
  }

  it("shows the next ones, and says nothing is left when the server has no more", async () => {
    open("grid", 45);
    await showing(1);
    expect(tiles()).toHaveLength(30);
    await refuseAll();
    expect(screen.queryByText(NOTHING_LEFT)).toBeNull();

    await showing(31);
    expect(tiles()).toHaveLength(15);
    expect(screen.queryByRole("heading", { level: 2, name: "Film 30" })).toBeNull();
    await refuseAll();
    expect(await screen.findByText(NOTHING_LEFT)).toBeDefined();
    expect(server.states.size).toBe(45);
  });

  it("says so when it can't ask, and not that nothing is left", async () => {
    open("grid", 31);
    await showing(1);
    const { fetch } = server;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      if (url.includes("/suggestions")) server.failing = true;
      return fetch(url, init);
    });
    await refuseAll();
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn’t load suggestions.");
    expect(screen.queryByText(NOTHING_LEFT)).toBeNull();

    server.failing = false;
    vi.stubGlobal("fetch", fetch);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await showing(31);
  });

  it("asks too when the deck used up the thirty", async () => {
    open("deck", 32);
    await showing(1);
    for (let n = 1; n <= 30; n++) await press("ArrowRight");
    await showing(31);
    await press("ArrowRight");
    await showing(32);
    fireEvent.click(screen.getByRole("radio", { name: "Grid" }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    await showing(32);
  });
});
