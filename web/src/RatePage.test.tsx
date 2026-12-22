// @vitest-environment jsdom
import type { Card, OmdbRecord, TitleKind, TitleState } from "@lantern/shared";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RatePage } from "./RatePage";

const card = (n: number, title: string, kind: TitleKind = "movie"): Card => ({
  title: {
    imdbId: `tt000000${n}`,
    kind,
    imdbType: kind === "movie" ? "movie" : "tvSeries",
    title,
    year: 2020,
    endYear: null,
    runtime: 100,
    genres: ["Drama"],
    rating: 7.5,
    votes: 9000 - n,
  },
  poster: false,
  record: null,
});

const RECORD: OmdbRecord = {
  imdbId: "tt0000001",
  title: "Copper Kitchen",
  type: "movie",
  year: 2020,
  endYear: null,
  ongoing: false,
  rated: null,
  released: null,
  runtime: 100,
  genres: ["Drama"],
  directors: [],
  writers: [],
  actors: [],
  plot: "A cook inherits a debt.",
  language: null,
  country: null,
  awards: null,
  hasPoster: false,
  seasons: null,
  scores: { imdb: null, rottenTomatoes: null, metacritic: null },
};

interface Call {
  method: string;
  path: string;
  kind: string | null;
  exclude: string[];
}

/** The routes the page uses, over a short list and three cards a deal. */
class FakeServer {
  pool = [
    card(1, "Copper Kitchen"),
    card(2, "Silver Echo"),
    card(3, "Little Clock"),
    card(4, "Open Hollow"),
    card(5, "Paper Foundry"),
    card(6, "Amber Harbour"),
    card(7, "Night Ferry", "series"),
  ];
  readonly states = new Map<string, TitleState>();
  readonly skips = new Set<string>();
  readonly calls: Call[] = [];
  readsExclude = true;
  /** Runs before a call takes effect: a promise holds the call up, a rejection is a lost connection. */
  before: (call: Call) => Promise<void> | undefined = () => undefined;

  readonly deals = () => this.calls.filter((call) => call.path === "/cards");

  readonly fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const { pathname, searchParams } = new URL(url, "http://lantern.test");
    const call: Call = {
      method: init.method ?? "GET",
      path: pathname.replace(/^.*\/v1/, ""),
      kind: searchParams.get("kind"),
      exclude: searchParams.get("exclude")?.split(",") ?? [],
    };
    this.calls.push(call);
    await this.before(call);

    const id = call.path.split("/")[2] ?? "";
    if (call.path === "/cards") return Response.json({ cards: this.deal(call) });
    if (call.path.endsWith("/record")) return Response.json({ record: null });
    if (call.path.endsWith("/skip")) {
      if (call.method === "POST") this.skips.add(id);
      else this.skips.delete(id);
      return Response.json({ skipped: call.method === "POST" });
    }
    if (call.method === "DELETE") return Response.json({ cleared: this.states.delete(id) });
    const { state } = JSON.parse(init.body as string) as { state: TitleState };
    this.states.set(id, state);
    return Response.json({ imdbId: id, state, updatedAt: 1 });
  };

  private deal({ kind, exclude }: Call): Card[] {
    return this.pool
      .filter(({ title }) => !this.states.has(title.imdbId) && !this.skips.has(title.imdbId))
      .filter(({ title }) => kind === null || title.kind === kind)
      .filter(({ title }) => !this.readsExclude || !exclude.includes(title.imdbId))
      .slice(0, 3);
  }
}

let server: FakeServer;
beforeEach(() => {
  server = new FakeServer();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const showing = (name: string) => screen.findByRole("heading", { level: 2, name });

/** Time for a late answer to reach the page. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

describe("the cards on the Rate page", () => {
  it("deals again when two are left, naming the ones it holds", async () => {
    const user = userEvent.setup();
    render(<RatePage />);
    await showing("Copper Kitchen");
    await settle();
    expect(server.deals()).toHaveLength(1);

    await user.keyboard("3");
    await showing("Silver Echo");
    await waitFor(() => expect(server.deals()).toHaveLength(2));
    expect(server.deals()[1]?.exclude).toEqual(["tt0000002", "tt0000003"]);
  });

  it("takes in no card it already holds, and shows each one once", async () => {
    server.readsExclude = false;
    const user = userEvent.setup();
    render(<RatePage />);
    for (const { title } of server.pool) {
      await showing(title.title);
      await user.keyboard("2");
    }
    expect(await screen.findByText(/^No more cards: every title/)).toBeDefined();
    expect(server.deals()[2]?.exclude).toEqual(["tt0000003", "tt0000004"]);
    expect(server.states.size).toBe(7);
  });

  it("starts over on another kind, and drops the cards of a deal still on its way", async () => {
    let release: () => void = () => undefined;
    server.before = ({ path, kind }) =>
      path === "/cards" && kind === null ? new Promise((resolve) => (release = resolve)) : undefined;
    const user = userEvent.setup();
    render(<RatePage />);
    await user.click(screen.getByRole("radio", { name: "Series" }));
    await showing("Night Ferry");

    release();
    await settle();
    await user.click(screen.getByRole("button", { name: /Amazing/ }));
    expect(await screen.findByText(/^No more cards for series/)).toBeDefined();
    expect(server.deals().map(({ kind }) => kind)).toEqual([null, "series", "series"]);
  });

  it("says nothing of a deal that failed after the kind changed", async () => {
    let lose: (reason: Error) => void = () => undefined;
    server.before = ({ path, kind }) =>
      path === "/cards" && kind === null ? new Promise((_, reject) => (lose = reject)) : undefined;
    const user = userEvent.setup();
    render(<RatePage />);
    await user.click(screen.getByRole("radio", { name: "Series" }));
    await showing("Night Ferry");

    lose(new TypeError("Failed to fetch"));
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Night Ferry" })).toBeDefined();
  });

  it("still undoes the last card after the kind changed", async () => {
    const user = userEvent.setup();
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("1");
    await showing("Silver Echo");
    await user.click(screen.getByRole("radio", { name: "Series" }));
    await showing("Night Ferry");
    expect(server.states.get("tt0000001")).toBe("awful");

    await user.click(screen.getByRole("button", { name: /Undo/ }));
    await showing("Copper Kitchen");
    await waitFor(() => expect(server.states.size).toBe(0));
  });

  it("saves a skip, and takes it back on Undo", async () => {
    const user = userEvent.setup();
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("{ArrowUp}");
    await showing("Silver Echo");
    expect([...server.skips]).toEqual(["tt0000001"]);

    await user.keyboard("z");
    await showing("Copper Kitchen");
    await waitFor(() => expect(server.skips.size).toBe(0));
  });

  it("asks for the plot of a card only when it came without one", async () => {
    server.pool = server.pool.map((dealt, i) => (i === 0 ? { ...dealt, record: RECORD } : dealt));
    render(<RatePage />);
    expect(await screen.findByText("A cook inherits a debt.")).toBeDefined();
    await waitFor(() =>
      expect(server.calls.filter(({ path }) => path.endsWith("/record")).map(({ path }) => path)).toEqual([
        "/titles/tt0000002/record",
      ]),
    );
  });
});

describe("Undo on the Rate page while the network is slow or fails", () => {
  const saves = () =>
    server.calls
      .filter(({ path }) => path.endsWith("/state"))
      .map(({ method, path }) => `${method} ${path.split("/")[2]}`);
  const undoFor = (n: number) => `DELETE tt000000${n}`;

  /** Holds up the first call of this method for a verdict, until the test lets it go or loses it. */
  function holdFirst(method: string) {
    const held = { release: () => {}, lose: () => {} };
    let first = true;
    server.before = (call) => {
      if (!first || call.method !== method || !call.path.endsWith("/state")) return undefined;
      first = false;
      return new Promise((resolve, reject) => {
        held.release = resolve;
        held.lose = () => reject(new TypeError("Failed to fetch"));
      });
    };
    return held;
  }

  async function rateTwo(user: ReturnType<typeof userEvent.setup>) {
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("3");
    await showing("Silver Echo");
    await user.keyboard("4");
    await showing("Little Clock");
  }

  it("tries the same card again after an Undo that failed", async () => {
    const user = userEvent.setup();
    const held = holdFirst("DELETE");
    await rateTwo(user);
    await user.keyboard("z");
    await showing("Silver Echo");
    await waitFor(() => expect(saves()).toContain(undoFor(2)));
    held.lose();
    expect((await screen.findByRole("alert")).textContent).toBe('Couldn’t undo "Silver Echo". Try again.');

    await user.keyboard("z");
    await waitFor(() => expect([...server.states]).toEqual([["tt0000001", "good"]]));
    expect(screen.getByRole("heading", { level: 2, name: "Silver Echo" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(saves()).toEqual(["PUT tt0000001", "PUT tt0000002", undoFor(2), undoFor(2)]);
  });

  it.each(["before", "after"])("forgets an Undo that fails %s the card gets a new verdict", async (when) => {
    const user = userEvent.setup();
    const held = holdFirst("DELETE");
    await rateTwo(user);
    await user.keyboard("z");
    await showing("Silver Echo");
    await waitFor(() => expect(saves()).toContain(undoFor(2)));
    if (when === "before") {
      held.lose();
      await screen.findByRole("alert");
    }
    await user.keyboard("2");
    await showing("Little Clock");
    held.lose();
    await waitFor(() => expect(server.states.get("tt0000002")).toBe("meh"));
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();

    await user.keyboard("z");
    await showing("Silver Echo");
    await user.keyboard("z");
    await showing("Copper Kitchen");
    await waitFor(() => expect(server.states.size).toBe(0));
    expect(saves().slice(-2)).toEqual([undoFor(2), undoFor(1)]);
    expect(screen.getByRole("button", { name: /Undo/ }).hasAttribute("disabled")).toBe(true);
  });

  it.each(["before", "after"])("takes the rating back when its Undo fails %s the card is skipped", async (when) => {
    const user = userEvent.setup();
    const held = holdFirst("DELETE");
    await rateTwo(user);
    await user.keyboard("z");
    await showing("Silver Echo");
    await waitFor(() => expect(saves()).toContain(undoFor(2)));
    if (when === "before") {
      held.lose();
      await screen.findByRole("alert");
    }
    await user.keyboard("{ArrowUp}");
    await showing("Little Clock");
    held.lose();
    await waitFor(() => expect([...server.skips]).toEqual(["tt0000002"]));
    expect([...server.states]).toEqual([["tt0000001", "good"]]);
    expect(saves()).toEqual(["PUT tt0000001", "PUT tt0000002", undoFor(2), undoFor(2)]);
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("neither skips nor rates a card while its old rating can't be taken back, and says so", async () => {
    const user = userEvent.setup();
    const undos: (() => void)[] = [];
    server.before = ({ method, path }) =>
      method === "DELETE" && path.endsWith("/state") && undos.length < 3
        ? new Promise((_, reject) => undos.push(() => reject(new TypeError("Failed to fetch"))))
        : undefined;
    const loseUndo = async (count: number) => {
      await waitFor(() => expect(undos).toHaveLength(count));
      undos.at(-1)?.();
      expect((await screen.findByRole("alert")).textContent).toBe('Couldn’t undo "Silver Echo". Try again.');
      await showing("Silver Echo");
    };
    await rateTwo(user);
    await user.keyboard("z");
    await loseUndo(1);
    await user.keyboard("{ArrowUp}");
    await showing("Little Clock");
    await loseUndo(2);
    await user.keyboard("1");
    await showing("Little Clock");
    await loseUndo(3);
    expect(server.skips.size).toBe(0);
    expect(server.states.get("tt0000002")).toBe("amazing");

    await user.keyboard("1");
    await showing("Little Clock");
    await waitFor(() => expect(server.states.get("tt0000002")).toBe("awful"));
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("takes the rating back when Undo is pressed on the skip that couldn't", async () => {
    const user = userEvent.setup();
    let undos = 0;
    let loseSecond: () => void = () => undefined;
    server.before = ({ method, path }) => {
      if (method !== "DELETE" || !path.endsWith("/state")) return undefined;
      undos += 1;
      if (undos === 1) return Promise.reject(new TypeError("Failed to fetch"));
      if (undos === 2) return new Promise((_, reject) => (loseSecond = () => reject(new TypeError("Failed to fetch"))));
      return undefined;
    };
    await rateTwo(user);
    await user.keyboard("z");
    await screen.findByRole("alert");
    await user.keyboard("{ArrowUp}");
    await showing("Little Clock");
    await user.keyboard("z");
    await showing("Silver Echo");
    loseSecond();
    await waitFor(() => expect([...server.states]).toEqual([["tt0000001", "good"]]));
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(server.skips.size).toBe(0);
  });

  it("sends the Undo after the save it takes back has answered", async () => {
    const user = userEvent.setup();
    const held = holdFirst("PUT");
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("3");
    await showing("Silver Echo");
    await user.keyboard("z");
    await showing("Copper Kitchen");
    await settle();
    expect(saves()).toEqual(["PUT tt0000001"]);

    held.release();
    await waitFor(() => expect(saves()).toEqual(["PUT tt0000001", undoFor(1)]));
    await settle();
    expect(server.states.size).toBe(0);
  });

  it("sends no Undo, and no complaint, for a save that failed", async () => {
    const user = userEvent.setup();
    const held = holdFirst("PUT");
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("3");
    await showing("Silver Echo");
    await user.keyboard("z");
    await showing("Copper Kitchen");

    held.lose();
    // A failed save puts its card back only after the card has left the screen.
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(saves()).toEqual(["PUT tt0000001"]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Copper Kitchen" })).toBeDefined();
  });

  it("keeps a new verdict given while the Undo still waits", async () => {
    const user = userEvent.setup();
    const held = holdFirst("PUT");
    render(<RatePage />);
    await showing("Copper Kitchen");
    await user.keyboard("3");
    await showing("Silver Echo");
    await user.keyboard("z");
    await showing("Copper Kitchen");
    await user.keyboard("4");
    await showing("Silver Echo");

    held.release();
    await waitFor(() => expect(saves()).toEqual(["PUT tt0000001", undoFor(1), "PUT tt0000001"]));
    await settle();
    expect([...server.states]).toEqual([["tt0000001", "amazing"]]);
  });

  it("deals no card again while its save is on its way", async () => {
    const waiting: (() => void)[] = [];
    server.before = ({ method }) => (method === "PUT" ? new Promise((resolve) => waiting.push(resolve)) : undefined);
    const user = userEvent.setup();
    render(<RatePage />);
    for (const { title } of server.pool) {
      await showing(title.title);
      await user.keyboard("2");
    }
    expect(await screen.findByText(/^No more cards: every title/)).toBeDefined();
    expect(server.states.size).toBe(0);

    for (const release of waiting) release();
    await waitFor(() => expect(server.states.size).toBe(7));
  });
});
