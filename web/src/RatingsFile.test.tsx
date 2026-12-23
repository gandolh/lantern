// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountPage } from "./AccountPage";
import { ApiError, request } from "./api";

vi.mock("./api", async (original) => ({ ...(await original<typeof import("./api")>()), request: vi.fn() }));
vi.mock("../vendor/ward/ward-auth-react.js", async (original) => {
  const idle = { pending: false, error: null };
  return {
    ...(await original<typeof import("../vendor/ward/ward-auth-react.js")>()),
    useSession: () => ({
      status: "signed_in",
      user: { username: "demo" },
      session: { origin: "local" },
      ward: { enabled: false, linked: false },
    }),
    useWardLink: () => ({ linked: false }),
    useWardResult: () => ({ result: null, error: null }),
    useLogout: () => ({ ...idle, logout: vi.fn() }),
    useWardSignOut: () => ({ ...idle, signOut: vi.fn() }),
  };
});

const TITLES = [
  {
    imdbId: "tt0000001",
    title: 'The "Quoted" 🎬\nTwo Lines',
    year: null,
    verdict: "not_interested",
    date: "2026-11-04T12:00:00.000Z",
  },
];
const EMPTY_POOL = { titles: 0, movies: 0, series: 0, importedAt: null, minVotes: null };

let answer: () => Promise<unknown>;
let saved: { name: string; blob: Blob }[];
const released: string[] = [];

const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  // Early on the 23rd in Auckland is still the 22nd in UTC: the name takes the person's own day.
  vi.stubEnv("TZ", "Pacific/Auckland");
  vi.setSystemTime(Date.UTC(2026, 11, 22, 12, 30));
  answer = () => Promise.resolve({ titles: TITLES });
  vi.mocked(request).mockImplementation(async (_method, path, parse) =>
    parse(path === "/v1/pool" ? EMPTY_POOL : await answer()),
  );
  saved = [];
  released.length = 0;
  const blobs = new Map<string, Blob>();
  URL.createObjectURL = (blob) => {
    const url = `blob:${blobs.size}`;
    blobs.set(url, blob as Blob);
    return url;
  };
  URL.revokeObjectURL = (url) => released.push(url);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    const blob = blobs.get(this.getAttribute("href") ?? "");
    if (blob) saved.push({ name: this.download, blob });
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const press = async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(screen.getByRole("button", { name: "Download your ratings" }));
};

describe("Download your ratings", () => {
  it("makes a file named for the day, with the answer as indented JSON, and lets its address go", async () => {
    render(<AccountPage />);
    await press();
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]?.name).toBe("lantern-ratings-2026-12-23.json");
    expect(saved[0]?.blob.type).toBe("application/json");
    expect(await readText(saved[0]?.blob ?? new Blob())).toBe(`{
  "titles": [
    {
      "imdbId": "tt0000001",
      "title": "The \\"Quoted\\" 🎬\\nTwo Lines",
      "year": null,
      "verdict": "not_interested",
      "date": "2026-11-04T12:00:00.000Z"
    }
  ]
}`);
    expect(released).toEqual([]);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(released).toEqual(["blob:0"]);
  });

  it("can't be pressed while the file is on its way", async () => {
    let arrive: (value: unknown) => void = () => {};
    answer = () => new Promise((resolve) => (arrive = resolve));
    render(<AccountPage />);
    await press();
    const button = screen.getByRole("button", { name: "Download your ratings" });
    expect(button).toHaveProperty("disabled", true);
    await act(async () => arrive({ titles: [] }));
    expect(button).toHaveProperty("disabled", false);
    expect(saved).toHaveLength(1);
  });

  it("says why it failed, and clears that on the next try", async () => {
    answer = () => Promise.reject(new ApiError(500, "internal", "Something broke."));
    render(<AccountPage />);
    await press();
    const failure = await screen.findByText(/Couldn’t download your ratings/);
    expect(failure.textContent).toBe("Couldn’t download your ratings. Something broke.");
    expect(saved).toEqual([]);
    answer = () => Promise.resolve({ titles: [] });
    await press();
    expect(screen.queryByText(/Couldn’t download your ratings/)).toBeNull();
  });
});
