// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { savedView, saveView, ViewToggle } from "./ViewToggle";

const KEY = "lantern.suggestions.view";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("the stored view", () => {
  it("is the grid when nothing is stored or the value is unknown", () => {
    expect(savedView()).toBe("grid");
    localStorage.setItem(KEY, "list");
    expect(savedView()).toBe("grid");
  });

  it("is the deck when the deck was chosen", () => {
    saveView("deck");
    expect(localStorage.getItem(KEY)).toBe("deck");
    expect(savedView()).toBe("deck");
  });

  it("falls back to the grid when storage can't be read, and a blocked write is ignored", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(savedView()).toBe("grid");
    expect(() => saveView("deck")).not.toThrow();
  });
});

describe("ViewToggle", () => {
  it("is a radio group of two named icons that stores the choice", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ViewToggle view="grid" onChange={onChange} />);
    expect(screen.getByRole("radiogroup", { name: "View" })).toBeDefined();
    expect(screen.getByRole("radio", { name: "Grid", checked: true }).getAttribute("title")).toBe("Grid");
    await user.click(screen.getByRole("radio", { name: "Deck" }));
    expect(onChange).toHaveBeenCalledWith("deck");
    expect(localStorage.getItem(KEY)).toBe("deck");
  });
});
