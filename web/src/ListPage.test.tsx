// @vitest-environment jsdom
import type { ListResponse } from "@lantern/shared";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitleList } from "./ListPage";
import { saveState } from "./titlesApi";

vi.mock("./titlesApi", () => ({ saveState: vi.fn() }));

const save = vi.mocked(saveState);

const RATED: ListResponse = {
  rows: [
    {
      title: {
        imdbId: "tt0000001",
        kind: "movie",
        imdbType: "movie",
        title: "A film",
        year: 2000,
        endYear: null,
        runtime: 90,
        genres: ["Drama"],
        rating: 7,
        votes: 5000,
      },
      state: "good",
      updatedAt: 1,
      poster: false,
      inPool: true,
    },
  ],
  next: null,
  counts: { awful: 0, meh: 0, good: 1, amazing: 0, not_interested: 0, want_to_watch: 0 },
};

beforeEach(() => {
  save.mockReset();
  save.mockResolvedValue(undefined);
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json(RATED)));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "");
});

describe("Undo on a list", () => {
  it("brings back the rating saved last, not the one the list was loaded with", async () => {
    const user = userEvent.setup();
    render(<TitleList choice={{ list: "ratings" }} empty="Nothing here." />);

    await user.click(await screen.findByRole("button", { name: "Amazing" }));
    expect(screen.getByRole("button", { name: "Amazing", pressed: true })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Amazing" }));
    expect(await screen.findByText("Nothing here.")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Amazing", pressed: true })).toBeDefined());
    expect(save).toHaveBeenLastCalledWith("tt0000001", "amazing");
  });
});

describe("Show more on a list", () => {
  it("says when it failed, and the button tries again", async () => {
    const second = RATED.rows.map((row) => ({
      ...row,
      title: { ...row.title, imdbId: "tt0000002", title: "Another film" },
    }));
    let tries = 0;
    vi.stubGlobal("fetch", (url: string) => {
      if (!url.includes("cursor=")) return Promise.resolve(Response.json({ ...RATED, next: "page2" }));
      tries += 1;
      if (tries === 1) return Promise.reject(new TypeError("Failed to fetch"));
      return Promise.resolve(Response.json({ ...RATED, rows: second }));
    });
    const user = userEvent.setup();
    render(<TitleList choice={{ list: "ratings" }} empty="Nothing here." />);

    await user.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Couldn’t load more. Try again.")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Show more" }));

    expect(await screen.findAllByText("Another film")).not.toHaveLength(0);
    expect(screen.queryByText("Couldn’t load more. Try again.")).toBeNull();
  });

  it("starts fresh when the kind changes while more titles are loading", async () => {
    const row = (n: number, title: string) => ({
      ...RATED,
      rows: RATED.rows.map((first) => ({ ...first, title: { ...first.title, imdbId: `tt000000${n}`, title } })),
    });
    let answerFilms: (res: Response) => void = () => undefined;
    vi.stubGlobal("fetch", (url: string) => {
      const series = url.includes("kind=series");
      if (!url.includes("cursor="))
        return Promise.resolve(Response.json({ ...row(series ? 3 : 1, "First page"), next: "page2" }));
      if (series) return Promise.resolve(Response.json(row(4, "A later series")));
      return new Promise((resolve) => (answerFilms = resolve));
    });
    const user = userEvent.setup();
    render(<TitleList choice={{ list: "ratings" }} empty="Nothing here." />);

    await user.click(await screen.findByRole("button", { name: "Show more" }));
    expect(screen.getByRole("button", { name: "Loading…" })).toBeDefined();
    await user.click(screen.getByRole("radio", { name: "Series" }));
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findAllByText("A later series")).not.toHaveLength(0);

    await act(async () => {
      answerFilms(Response.json(row(2, "A later film")));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryAllByText("A later series")).not.toHaveLength(0);
    expect(screen.queryByText("A later film")).toBeNull();
  });

  it("never asks for more of the new list with the old list's cursor", async () => {
    const asked: string[] = [];
    let answerSeries: () => void = () => undefined;
    vi.stubGlobal("fetch", (url: string) => {
      const { searchParams } = new URL(url, "http://lantern.test");
      const kind = searchParams.get("kind") ?? "all";
      const cursor = searchParams.get("cursor");
      if (cursor !== null) asked.push(`${kind} ${cursor}`);
      const page = () => Response.json({ ...RATED, next: cursor === null ? `after-${kind}` : null });
      if (kind !== "series" || cursor !== null) return Promise.resolve(page());
      return new Promise((resolve) => (answerSeries = () => resolve(page())));
    });
    const user = userEvent.setup();
    render(<TitleList choice={{ list: "ratings" }} empty="Nothing here." />);
    await screen.findByRole("button", { name: "Show more" });

    await user.click(screen.getByRole("radio", { name: "Series" }));
    for (const button of screen.queryAllByRole("button", { name: "Show more" })) await user.click(button);
    answerSeries();
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(asked).toEqual(["series after-series"]));
  });
});
