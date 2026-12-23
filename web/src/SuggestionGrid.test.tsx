// @vitest-environment jsdom
import type { PoolTitle, Suggestion, SuggestionsResponse } from "@lantern/shared";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "./api";
import { SuggestionsPage } from "./SuggestionsPage";
import { getRecord, saveState } from "./titlesApi";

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

const headings = () => screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const line = () => screen.queryByRole("status");
const undoLink = () => screen.getByRole("button", { name: "Undo" });
const NOTHING_LEFT = "Nothing left to suggest from what you rated. Rate a few more.";

/** Every save waits until the test answers it. */
function holdSaves() {
  const waiting = new Map<string, { worked: () => void; failed: () => void }>();
  save.mockImplementation(
    (id, state) =>
      new Promise<void>((resolve, reject) => {
        waiting.set(`${id}:${state ?? "none"}`, { worked: () => resolve(), failed: () => reject(new Error("no")) });
      }),
  );
  return (key: string, how: "worked" | "failed") =>
    act(async () => {
      const held = waiting.get(key);
      if (!held) throw new Error(`nothing waits for ${key}`);
      waiting.delete(key);
      held[how]();
      await Promise.resolve();
    });
}

async function rate(user: ReturnType<typeof userEvent.setup>, name: string, verdict: string) {
  await user.click(within(await tileOf(name)).getByRole("button", { name: verdict }));
}

const COPPER_GOOD = "tt0000001:good";
const COPPER_UNDO = "tt0000001:none";
const ECHO_MEH = "tt0000002:meh";
const ECHO_UNDO = "tt0000002:none";

describe("Undo in the suggestions grid", () => {
  it("names the last change and puts the tile back in its place", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Silver Echo", "Good");
    await waitFor(() => expect(line()?.textContent).toBe("Silver Echo is now good. Undo"));
    await user.click(undoLink());
    await waitFor(() => expect(headings()).toEqual(["Copper Kitchen", "Silver Echo"]));
    expect(save).toHaveBeenLastCalledWith("tt0000002", null);
    expect(line()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Silver Echo" }));
    expect(within(await tileOf("Silver Echo")).queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("leaves the focus alone when the person has gone elsewhere", async () => {
    const answer = holdSaves();
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await user.click(undoLink());
    screen.getByRole("radio", { name: "Grid" }).focus();
    await answer(COPPER_UNDO, "worked");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Grid" }));
  });

  it("says when the Undo failed, keeps the focus, and works on the next try", async () => {
    const answer = holdSaves();
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await user.click(undoLink());
    await answer(COPPER_UNDO, "failed");
    expect(line()?.textContent).toBe("Copper Kitchen is now good. Undo Couldn’t undo. Try again.");
    expect(headings()).toEqual(["Silver Echo"]);
    expect(document.activeElement).toBe(undoLink());
    await user.click(undoLink());
    await answer(COPPER_UNDO, "worked");
    expect(headings()).toEqual(["Copper Kitchen", "Silver Echo"]);
    expect(line()).toBeNull();
  });

  it("sends one delete for two quick presses", async () => {
    const answer = holdSaves();
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await user.click(undoLink());
    await user.click(undoLink());
    expect(save.mock.calls).toEqual([
      ["tt0000001", "good"],
      ["tt0000001", null],
    ]);
  });

  it("undoes only the last of two verdicts", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await rate(user, "Silver Echo", "Meh");
    await waitFor(() => expect(line()?.textContent).toBe("Silver Echo is now meh. Undo"));
    await user.click(undoLink());
    await waitFor(() => expect(headings()).toEqual(["Silver Echo"]));
    expect(save.mock.calls.filter(([, state]) => state === null)).toEqual([["tt0000002", null]]);
    expect(line()).toBeNull();
  });

  it.each([
    { undo: "worked", tiles: ["Copper Kitchen"] },
    { undo: "failed", tiles: [] },
  ] as const)("keeps a newer line when an older Undo $undo after it", async ({ undo, tiles }) => {
    const answer = holdSaves();
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await user.click(undoLink());
    await rate(user, "Silver Echo", "Meh");
    await answer(ECHO_MEH, "worked");
    await answer(COPPER_UNDO, undo);
    expect(line()?.textContent).toBe("Silver Echo is now meh. Undo");
    expect(headings()).toEqual(tiles);
  });

  it.each([
    { undo: "worked", tiles: ["Copper Kitchen"] },
    { undo: "failed", tiles: [] },
  ] as const)("shows the newer line when an older Undo $undo before its save", async ({ undo, tiles }) => {
    const answer = holdSaves();
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await user.click(undoLink());
    await rate(user, "Silver Echo", "Meh");
    await answer(COPPER_UNDO, undo);
    await answer(ECHO_MEH, "worked");
    expect(line()?.textContent).toBe("Silver Echo is now meh. Undo");
    expect(headings()).toEqual(tiles);
  });

  it.each([
    { first: COPPER_UNDO, firstHow: "worked", second: ECHO_UNDO, secondHow: "worked", tiles: 2, text: null },
    { first: ECHO_UNDO, firstHow: "worked", second: COPPER_UNDO, secondHow: "worked", tiles: 2, text: null },
    { first: COPPER_UNDO, firstHow: "failed", second: ECHO_UNDO, secondHow: "worked", tiles: 1, text: null },
    { first: ECHO_UNDO, firstHow: "worked", second: COPPER_UNDO, secondHow: "failed", tiles: 1, text: null },
    {
      first: ECHO_UNDO,
      firstHow: "failed",
      second: COPPER_UNDO,
      secondHow: "worked",
      tiles: 1,
      text: "Silver Echo is now meh. Undo Couldn’t undo. Try again.",
    },
    {
      first: COPPER_UNDO,
      firstHow: "worked",
      second: ECHO_UNDO,
      secondHow: "failed",
      tiles: 1,
      text: "Silver Echo is now meh. Undo Couldn’t undo. Try again.",
    },
  ] as const)(
    "with two Undos on their way: $first $firstHow, then $second $secondHow",
    async ({ first, firstHow, second, secondHow, tiles, text }) => {
      const answer = holdSaves();
      const user = userEvent.setup();
      render(<SuggestionsPage />);
      await rate(user, "Copper Kitchen", "Good");
      await answer(COPPER_GOOD, "worked");
      await user.click(undoLink());
      await rate(user, "Silver Echo", "Meh");
      await answer(ECHO_MEH, "worked");
      await user.click(undoLink());
      await answer(first, firstHow);
      await answer(second, secondHow);
      expect(headings()).toHaveLength(tiles);
      expect(line()?.textContent ?? null).toBe(text);
    },
  );

  it("brings the last tile back after nothing was left to suggest", async () => {
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Amazing");
    await rate(user, "Silver Echo", "Awful");
    await screen.findByText(NOTHING_LEFT);
    expect(line()?.textContent).toBe("Silver Echo is now awful. Undo");
    await user.click(undoLink());
    await waitFor(() => expect(headings()).toEqual(["Silver Echo"]));
    expect(screen.queryByText(NOTHING_LEFT)).toBeNull();
    await rate(user, "Silver Echo", "Good");
    expect(await screen.findByText(NOTHING_LEFT)).toBeDefined();
    expect(headings()).toEqual([]);
  });

  it("puts a tile first when new titles came meanwhile", async () => {
    const answer = holdSaves();
    let asked = 0;
    ask.mockImplementation((_method, _path, parse) => {
      asked += 1;
      const [first] = SUGGESTIONS;
      const next = { ...first, title: film("tt0000003", "Paper Harbor", 2021) };
      return Promise.resolve(parse({ suggestions: [asked === 1 ? first : next], rated: 4, liked: 2 }));
    });
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await answer(COPPER_GOOD, "worked");
    await screen.findByRole("heading", { name: "Paper Harbor" });
    await user.click(undoLink());
    await answer(COPPER_UNDO, "worked");
    expect(headings()).toEqual(["Copper Kitchen", "Paper Harbor"]);
  });

  it("has no line in the deck, nor after coming back from it", async () => {
    vi.mocked(getRecord).mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<SuggestionsPage />);
    await rate(user, "Copper Kitchen", "Good");
    await screen.findByRole("status");
    await user.click(screen.getByRole("radio", { name: "Deck" }));
    expect(screen.queryByText(/is now good/)).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Grid" }));
    expect(screen.queryByText(/is now good/)).toBeNull();
  });
});
