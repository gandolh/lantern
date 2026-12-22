// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hrefOf, navigate, useRoute } from "./route";
import { SearchPage } from "./SearchPage";

/** The page fed from the address, as the app does it. */
function AtTheAddress() {
  const route = useRoute();
  return route.page === "search" ? <SearchPage query={route.query} /> : null;
}

const field = () => screen.getByRole<HTMLInputElement>("searchbox");

beforeEach(() => {
  window.history.replaceState(null, "", hrefOf({ page: "search", query: "dune" }));
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ results: [] })));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the search field and the address", () => {
  it("empties on a tap on the Search tab, stays empty, and takes the words back on Back", async () => {
    render(<AtTheAddress />);
    expect(field().value).toBe("dune");

    act(() => {
      navigate(hrefOf({ page: "search", query: "" }));
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(field().value).toBe("");
    expect(window.location.search).toBe("");

    vi.useRealTimers();
    act(() => {
      window.history.back();
    });
    await waitFor(() => expect(field().value).toBe("dune"));
    expect(window.location.search).toBe("?q=dune");
  });

  it("drops words still waiting for the timer when the tab is tapped", () => {
    render(<AtTheAddress />);
    fireEvent.change(field(), { target: { value: "dune two" } });
    act(() => {
      navigate(hrefOf({ page: "search", query: "" }));
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(field().value).toBe("");
    expect(window.location.search).toBe("");
  });

  it("moves the address after the typing, and leaves the typed spaces in the field", () => {
    render(<AtTheAddress />);
    fireEvent.change(field(), { target: { value: "dune " } });
    fireEvent.change(field(), { target: { value: "dune part " } });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(window.location.search).toBe("?q=dune+part");
    expect(field().value).toBe("dune part ");
  });
});
