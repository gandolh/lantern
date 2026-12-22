// @vitest-environment jsdom
import type { ListResponse } from "@lantern/shared";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
