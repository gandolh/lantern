// @vitest-environment jsdom
import type { ListResponse, ListRow, TitleState } from "@lantern/shared";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RatingsPage } from "./ListPages";

const idOf = (n: number) => `tt${String(n).padStart(7, "0")}`;

const row = (n: number, state: TitleState): ListRow => ({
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
    votes: 9000 - n,
  },
  state,
  updatedAt: 1,
  poster: false,
  inPool: true,
});

const RATED = new Set<TitleState | undefined>(["awful", "meh", "good", "amazing"]);

/** Twenty ratings: films 1 to 10 are good, 11 to 20 amazing. */
class FakeServer {
  readonly states = new Map<string, TitleState>(
    Array.from({ length: 20 }, (_, i) => [idOf(i + 1), i < 10 ? "good" : "amazing"]),
  );
  readonly lists: string[] = [];
  /** Holds up a change on its way to the server, or a list on its way back. A rejection is a lost connection. */
  before: (method: string, path: string) => Promise<void> | undefined = () => undefined;

  readonly fetch = async (address: string, init: RequestInit = {}): Promise<Response> => {
    const { pathname, search, searchParams } = new URL(address, "http://lantern.test");
    const path = `${pathname.replace(/^.*\/v1/, "")}${search}`;
    const method = init.method ?? "GET";
    if (method === "GET") {
      this.lists.push(path);
      const list = this.list(pathname, searchParams.get("rating"));
      await this.before(method, path);
      return Response.json(list);
    }
    await this.before(method, path);
    const id = pathname.split("/").at(-2) ?? "";
    if (method === "DELETE") return Response.json({ cleared: this.states.delete(id) });
    const { state } = JSON.parse(init.body as string) as { state: TitleState };
    this.states.set(id, state);
    return Response.json({ imdbId: id, state, updatedAt: 1 });
  };

  private list(pathname: string, rating: string | null): ListResponse {
    const counts = { awful: 0, meh: 0, good: 0, amazing: 0, not_interested: 0, want_to_watch: 0 };
    for (const state of this.states.values()) counts[state] += 1;
    const rows = Array.from({ length: 20 }, (_, i) => i + 1).flatMap((n) => {
      const state = this.states.get(idOf(n));
      if (state === undefined) return [];
      if (pathname.endsWith("/not-interested")) return state === "not_interested" ? [row(n, state)] : [];
      return (rating === null ? RATED.has(state) : state === rating) ? [row(n, state)] : [];
    });
    return { rows, next: null, counts };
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
  window.history.replaceState(null, "");
});

/** What the tabs say, such as "All 20". */
const tabs = () =>
  screen.getAllByRole("tab").map((tab) => [...tab.childNodes].map((node) => node.textContent).join(" "));
const says = (all: number, awful: number, good: number, amazing: number, notInterested = 0) => [
  `All ${all}`,
  `Awful ${awful}`,
  "Meh 0",
  `Good ${good}`,
  `Amazing ${amazing}`,
  `Not interested ${notInterested}`,
];

const verdict = (n: number, name: string) =>
  within(screen.getByRole("group", { name: `Your verdict on Film ${n}` })).getByRole("button", { name });
const films = () => screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

async function open() {
  const user = userEvent.setup();
  render(<RatingsPage />);
  await waitFor(() => expect(tabs()).toEqual(says(20, 0, 10, 10)));
  return user;
}

/** Holds up the first call of this kind until the test lets it go. */
function hold(wanted: string, path: string) {
  const held = { go: () => {}, waiting: false };
  let first = true;
  server.before = (method, asked) => {
    if (!first || method !== wanted || !asked.includes(path)) return undefined;
    first = false;
    held.waiting = true;
    return new Promise((resolve) => (held.go = resolve));
  };
  return held;
}

describe("the numbers on the Ratings tabs", () => {
  it("come with the list, which the page asks for once", async () => {
    await open();
    await settle();
    expect(server.lists).toEqual(["/lists/ratings"]);
  });

  it("follow each change, and Undo", async () => {
    const user = await open();
    await user.click(verdict(1, "Awful"));
    await waitFor(() => expect(tabs()).toEqual(says(20, 1, 9, 10)));
    await user.click(verdict(11, "Want to watch"));
    await waitFor(() => expect(tabs()).toEqual(says(19, 1, 9, 9)));

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(tabs()).toEqual(says(20, 1, 9, 10)));
    expect(server.lists).toHaveLength(1);
  });

  it("follow a title that is rated twice, then cleared", async () => {
    const user = await open();
    await user.click(verdict(1, "Awful"));
    await user.click(verdict(1, "Amazing"));
    await waitFor(() => expect(tabs()).toEqual(says(20, 0, 9, 11)));
    await user.click(verdict(1, "Amazing"));
    await waitFor(() => expect(tabs()).toEqual(says(19, 0, 9, 10)));
  });

  it("stay as they are when a change or an Undo doesn't save", async () => {
    const user = await open();
    await user.click(verdict(1, "Not interested"));
    await waitFor(() => expect(tabs()).toEqual(says(19, 0, 9, 10, 1)));

    server.before = (method) => (method === "PUT" ? Promise.reject(new TypeError("Failed to fetch")) : undefined);
    await user.click(verdict(2, "Awful"));
    expect((await screen.findByRole("alert")).textContent).toContain("That didn’t save.");
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await screen.findByText(/Couldn’t undo/);
    expect(tabs()).toEqual(says(19, 0, 9, 10, 1));
  });

  it("stay while another tab loads, and when it can't", async () => {
    const user = await open();
    await user.click(verdict(1, "Awful"));
    await waitFor(() => expect(tabs()).toEqual(says(20, 1, 9, 10)));

    server.before = (method) => (method === "GET" ? Promise.reject(new TypeError("Failed to fetch")) : undefined);
    await user.click(screen.getByRole("tab", { name: /^Good/ }));
    expect(tabs()).toEqual(says(20, 1, 9, 10));
    await screen.findByText(/Couldn’t load the list/);
    expect(tabs()).toEqual(says(20, 1, 9, 10));
  });

  it("are right after a change that was saved only when another tab was open", async () => {
    const user = await open();
    await user.click(screen.getByRole("tab", { name: /^Good/ }));
    await waitFor(() => expect(films()).toHaveLength(10));
    const save = hold("PUT", idOf(1));
    await user.click(verdict(1, "Awful"));
    await waitFor(() => expect(save.waiting).toBe(true));
    await user.click(screen.getByRole("tab", { name: /^All/ }));
    await waitFor(() => expect(films()).toHaveLength(20));
    expect(tabs()).toEqual(says(20, 0, 10, 10));

    save.go();
    await waitFor(() => expect(tabs()).toEqual(says(20, 1, 9, 10)));
    expect(films()).toHaveLength(20);
    expect(films()).toContain("Film 1");
  });

  it("are right after an Undo that was saved only when another tab was open", async () => {
    const user = await open();
    await user.click(screen.getByRole("tab", { name: /^Good/ }));
    await waitFor(() => expect(films()).toHaveLength(10));
    await user.click(verdict(1, "Awful"));
    await waitFor(() => expect(tabs()).toEqual(says(20, 1, 9, 10)));
    const undo = hold("PUT", idOf(1));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(undo.waiting).toBe(true));
    await user.click(screen.getByRole("tab", { name: /^Awful/ }));
    await waitFor(() => expect(films()).toEqual(["Film 1"]));

    undo.go();
    await waitFor(() => expect(films()).toEqual([]));
    expect(tabs()).toEqual(says(20, 0, 10, 10));
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("have a change that was saved after the next list was read", async () => {
    const user = await open();
    const list = hold("GET", "rating=good");
    await user.click(screen.getByRole("tab", { name: /^Good/ }));
    await waitFor(() => expect(list.waiting).toBe(true));
    // The old rows are still there, and can be rated.
    await user.click(verdict(11, "Awful"));
    await waitFor(() => expect(server.states.get(idOf(11))).toBe("awful"));
    list.go();
    await waitFor(() => expect(films()).toHaveLength(10));
    expect(tabs()).toEqual(says(20, 1, 10, 9));
  });
});
