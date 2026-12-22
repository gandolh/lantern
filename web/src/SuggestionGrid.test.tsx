// @vitest-environment jsdom
import type { PoolTitle, Suggestion, SuggestionsResponse } from "@lantern/shared";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "./api";
import { SuggestionsPage } from "./SuggestionsPage";
import { saveState } from "./titlesApi";

vi.mock("./api", () => ({ request: vi.fn() }));
vi.mock("./titlesApi", () => ({ saveState: vi.fn(), getRecord: vi.fn() }));

const ask = vi.mocked(request);
const save = vi.mocked(saveState);

const film = (imdbId: string, title: string, year: number): PoolTitle => ({
  imdbId,
  kind: "movie",
  imdbType: "movie",
  title,
  year,
  endYear: null,
  runtime: 100,
  genres: ["Drama"],
  rating: 7.5,
  votes: 1000,
});

const SUGGESTIONS: Suggestion[] = [
  {
    title: film("tt0000001", "Copper Kitchen", 2023),
    poster: false,
    because: { imdbId: "tt0000009", title: "Quiet Tide" },
  },
  {
    title: film("tt0000002", "Silver Echo", 2022),
    poster: false,
    because: { imdbId: "tt0000008", title: "Slow Engine" },
  },
];

beforeEach(() => {
  ask.mockReset();
  ask.mockImplementation((_method, _path, parse) => {
    const saved = save.mock.calls.map(([id]) => id);
    const suggestions = SUGGESTIONS.filter(({ title }) => !saved.includes(title.imdbId));
    const body: SuggestionsResponse = { suggestions, rated: 4, liked: 2 };
    return Promise.resolve(parse(body));
  });
  save.mockReset();
  save.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function tileOf(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name });
  const tile = heading.closest("li");
  if (!tile) throw new Error(`no tile for ${name}`);
  return tile;
}

describe("the suggestions grid", () => {
  it("opens as a grid of tiles, each with its reason and a link to the title", async () => {
    render(<SuggestionsPage />);
    const list = await screen.findByRole("list", { name: "Suggested titles" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("radio", { name: "Grid", checked: true })).toBeDefined();
    const tile = await tileOf("Copper Kitchen");
    expect(within(tile).getByRole("link", { name: "Copper Kitchen" }).getAttribute("href")).toContain("tt0000001");
    expect(within(tile).getByText(/Because you liked/).textContent).toBe("Because you liked Quiet Tide");
  });

  it("saves a rating and takes the tile out", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    const tile = await tileOf("Copper Kitchen");
    await user.click(within(tile).getByRole("button", { name: "Good" }));
    expect(save).toHaveBeenCalledWith("tt0000001", "good");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Copper Kitchen" })).toBeNull());
    expect(screen.getByRole("heading", { name: "Silver Echo" })).toBeDefined();
  });

  it("saves Want to watch from the poster's corner and takes the tile out", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    const tile = await tileOf("Silver Echo");
    await user.click(within(tile).getByRole("button", { name: "Want to watch" }));
    expect(save).toHaveBeenCalledWith("tt0000002", "want_to_watch");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Silver Echo" })).toBeNull());
  });

  it("keeps the tile and says so when the save fails", async () => {
    save.mockRejectedValue(new Error("no"));
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    const tile = await tileOf("Copper Kitchen");
    await user.click(within(tile).getByRole("button", { name: "Not interested" }));
    expect(await within(tile).findByRole("alert")).toHaveProperty("textContent", "That didn’t save. Try again.");
    expect(screen.getByRole("heading", { name: "Copper Kitchen" })).toBeDefined();
    expect(within(tile).queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("shows the last line when every tile is gone", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await user.click(within(await tileOf("Copper Kitchen")).getByRole("button", { name: "Amazing" }));
    await user.click(within(await tileOf("Silver Echo")).getByRole("button", { name: "Awful" }));
    expect(await screen.findByText("Nothing left to suggest from what you rated. Rate a few more.")).toBeDefined();
  });
});
