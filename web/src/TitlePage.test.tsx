// @vitest-environment jsdom
import type { OmdbRecord, TitleItem, TitleState } from "@lantern/shared";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitlePage } from "./TitlePage";

const ID = "tt0000001";

const RECORD: OmdbRecord = {
  imdbId: ID,
  title: "A film",
  type: "movie",
  year: 2000,
  endYear: null,
  ongoing: false,
  rated: null,
  released: null,
  runtime: 90,
  genres: ["Drama"],
  directors: [],
  writers: [],
  actors: [],
  plot: null,
  language: null,
  country: null,
  awards: null,
  hasPoster: false,
  seasons: null,
  scores: { imdb: null, rottenTomatoes: null, metacritic: null },
};

const ITEM: TitleItem = {
  title: {
    imdbId: ID,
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
  state: "amazing",
  poster: false,
};

const stored = (state: TitleState) => Response.json({ row: { imdbId: ID, state, updatedAt: 1 } });
const notListed = () => Response.json({ code: "not_found", message: "No such title." }, { status: 404 });

let title: () => Promise<Response>;
let state: () => Promise<Response>;
let record: OmdbRecord | null;

beforeEach(() => {
  record = RECORD;
  vi.stubGlobal("fetch", (url: string) => {
    if (url.endsWith("/record")) return Promise.resolve(Response.json({ record }));
    return url.endsWith("/state") ? state() : title();
  });
  state = () => Promise.reject(new Error("not asked for in this test"));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const amazing = () => screen.queryByRole("button", { name: "Amazing" });

describe("the verdict on a title page", () => {
  it("waits for the title when the record answers first, then shows the rating", async () => {
    let answer: (res: Response) => void = () => undefined;
    title = () => new Promise((resolve) => (answer = resolve));
    render(<TitlePage id={ID} />);

    await screen.findByRole("heading", { level: 1, name: "A film" });
    expect(amazing()).toBeNull();

    answer(Response.json(ITEM));
    expect(await screen.findByRole("button", { name: "Amazing", pressed: true })).toBeDefined();
  });

  it("asks for the stored verdict of a title that left the list", async () => {
    let answer: ((res: Response) => void) | undefined;
    title = () => new Promise((resolve) => setTimeout(() => resolve(notListed()), 50));
    state = () => new Promise((resolve) => (answer = resolve));
    render(<TitlePage id={ID} />);

    // The record can draw the heading before the page has asked for the verdict.
    await screen.findByRole("heading", { level: 1, name: "A film" });
    await vi.waitFor(() => expect(answer).toBeDefined());
    expect(amazing()).toBeNull();

    answer?.(stored("amazing"));
    expect(await screen.findByRole("button", { name: "Amazing", pressed: true })).toBeDefined();
  });

  it("says when the verdict didn't load, and asks again", async () => {
    let tries = 0;
    title = () => Promise.resolve(notListed());
    state = () => Promise.resolve(++tries === 1 ? Response.json({}, { status: 500 }) : stored("amazing"));
    render(<TitlePage id={ID} />);

    expect(await screen.findByText("Couldn’t load your verdict.")).toBeDefined();
    expect(amazing()).toBeNull();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: "Amazing", pressed: true })).toBeDefined();
  });

  it("shows the stored verdict of a title that left the list and has no OMDb record", async () => {
    record = null;
    title = () => Promise.resolve(notListed());
    state = () => Promise.resolve(stored("amazing"));
    render(<TitlePage id={ID} />);

    expect(await screen.findByRole("button", { name: "Amazing", pressed: true })).toBeDefined();
    expect(screen.getByRole("heading", { level: 1, name: "Not in Lantern’s list" })).toBeDefined();
  });

  it("offers no picker for a title with no place in the list, no record and no verdict", async () => {
    record = null;
    title = () => Promise.resolve(notListed());
    state = () => Promise.resolve(Response.json({ row: null }));
    render(<TitlePage id={ID} />);

    expect(await screen.findByRole("heading", { level: 1, name: "Not in Lantern’s list" })).toBeDefined();
    expect(amazing()).toBeNull();
  });
});
