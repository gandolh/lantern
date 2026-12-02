import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SuggestionKinds } from "./SuggestionKinds";

describe("SuggestionKinds", () => {
  it("marks All as current and links the other two", () => {
    const html = renderToStaticMarkup(<SuggestionKinds kind={undefined} />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>All titles/);
    expect(html).toMatch(/href="\/(lantern\/)?films"[^>]*>Only films/);
    expect(html).toMatch(/href="\/(lantern\/)?series"[^>]*>Only series/);
  });

  it("marks the kind page as current and links back to All", () => {
    const html = renderToStaticMarkup(<SuggestionKinds kind="movie" />);
    expect(html).toMatch(/aria-current="page"[^>]*>Only films/);
    expect(html).toMatch(/href="[^"]*"[^>]*>All titles/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
});
