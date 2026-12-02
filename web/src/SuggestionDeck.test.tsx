// @vitest-environment jsdom
import type { PoolTitle, Suggestion, SuggestionsResponse } from "@lantern/shared";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "./api";
import { SuggestionsPage } from "./SuggestionsPage";
import { getRecord, saveState } from "./titlesApi";

vi.mock("./api", () => ({ request: vi.fn() }));
vi.mock("./titlesApi", () => ({ saveState: vi.fn(), getRecord: vi.fn() }));

const ask = vi.mocked(request);
const save = vi.mocked(saveState);
const record = vi.mocked(getRecord);

const film = (n: number, title: string): PoolTitle => ({
  imdbId: `tt000000${n}`,
  kind: "movie",
  imdbType: "movie",
  title,
  year: 2020,
  endYear: null,
  runtime: 100,
  genres: ["Drama"],
  rating: 7.5,
  votes: 1000,
});

const suggestion = (n: number, title: string): Suggestion => ({
  title: film(n, title),
  poster: false,
  because: { imdbId: "tt0000099", title: "Quiet Tide" },
});

const FOUR = [
  suggestion(1, "Copper Kitchen"),
  suggestion(2, "Silver Echo"),
  suggestion(3, "Little Clock"),
  suggestion(4, "Open Hollow"),
];

function answer(...batches: Suggestion[][]) {
  let call = 0;
  ask.mockImplementation((_method, _path, parse) => {
    const suggestions = batches[Math.min(call++, batches.length - 1)] ?? [];
    const body: SuggestionsResponse = { suggestions, rated: 6, liked: 3 };
    return Promise.resolve(parse(body));
  });
}

beforeEach(() => {
  localStorage.setItem("lantern.suggestions.view", "deck");
  ask.mockReset();
  answer(FOUR);
  save.mockReset();
  save.mockResolvedValue(undefined);
  record.mockReset();
  record.mockResolvedValue({ record: null });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const showing = (name: string) => screen.findByRole("heading", { name });

describe("the suggestions deck", () => {
  it("opens from the stored choice as one card with its reason, the rating bar and the quiet actions", async () => {
    render(<SuggestionsPage />);
    await showing("Copper Kitchen");
    expect(screen.getByRole("radio", { name: "Deck", checked: true })).toBeDefined();
    expect(screen.queryByRole("list", { name: "Suggested titles" })).toBeNull();
    expect(screen.getByText(/Because you liked/).textContent).toBe("Because you liked Quiet Tide");
    const verdict = screen.getByRole("group", { name: "Your verdict on Copper Kitchen" });
    for (const name of ["Awful", "Meh", "Good", "Amazing", "Not interested", "Want to watch"]) {
      expect(within(verdict).getByRole("button", { name: new RegExp(name) })).toBeDefined();
    }
    expect(screen.getByRole("button", { name: /Undo/ }).hasAttribute("disabled")).toBe(true);
    await waitFor(() => expect(record).toHaveBeenCalledTimes(2));
    expect(record.mock.calls.map(([id]) => id)).toEqual(["tt0000001", "tt0000002"]);
  });

  it("rates on 1-4, swipes on the arrows, skips on up without saving and undoes on Z", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await showing("Copper Kitchen");

    await user.keyboard("3");
    await showing("Silver Echo");
    await user.keyboard("{ArrowLeft}");
    await showing("Little Clock");
    await user.keyboard("{ArrowUp}");
    await showing("Open Hollow");
    expect(save.mock.calls).toEqual([
      ["tt0000001", "good"],
      ["tt0000002", "not_interested"],
    ]);

    await user.keyboard("z");
    await showing("Little Clock");
    expect(save).toHaveBeenCalledTimes(2);
    await user.keyboard("z");
    await showing("Silver Echo");
    expect(save).toHaveBeenLastCalledWith("tt0000002", null);
  });

  it("saves from the rating bar and the quiet actions, and the Undo button takes the last one back", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await showing("Copper Kitchen");
    await user.click(screen.getByRole("button", { name: "Want to watch" }));
    await showing("Silver Echo");
    await user.click(screen.getByRole("button", { name: /Amazing/ }));
    await showing("Little Clock");
    expect(save.mock.calls).toEqual([
      ["tt0000001", "want_to_watch"],
      ["tt0000002", "amazing"],
    ]);
    await user.click(screen.getByRole("button", { name: /Undo/ }));
    await showing("Silver Echo");
    expect(save).toHaveBeenLastCalledWith("tt0000002", null);
  });

  it("brings the card back with a line when the save fails", async () => {
    save.mockRejectedValue(new Error("no"));
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await showing("Copper Kitchen");
    await user.keyboard("1");
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", '"Copper Kitchen" didn’t save. Try again.');
    expect(screen.getByRole("heading", { name: "Copper Kitchen" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Undo/ }).hasAttribute("disabled")).toBe(true);
  });

  it("asks the server again when the cards run out, then says nothing is left", async () => {
    const two = FOUR.slice(0, 2);
    answer(two, [...two, suggestion(5, "Paper Foundry")], two);
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await showing("Copper Kitchen");
    await user.keyboard("4");
    await showing("Silver Echo");
    await user.keyboard("{ArrowUp}");
    await showing("Paper Foundry");
    expect(ask).toHaveBeenCalledTimes(2);

    await user.keyboard("2");
    expect(await screen.findByText("Nothing left to suggest from what you rated. Rate a few more.")).toBeDefined();
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it("leaves the keys alone in the grid", async () => {
    localStorage.setItem("lantern.suggestions.view", "grid");
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await screen.findByRole("list", { name: "Suggested titles" });
    await user.keyboard("3{ArrowRight}");
    expect(save).not.toHaveBeenCalled();
  });
});
