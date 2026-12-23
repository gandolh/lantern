import { errorBodySchema, poolInfoSchema, type SearchResponse } from "@lantern/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildTestApp, seedPool, signIn, type TestApp } from "../../testing.js";

let test: TestApp | undefined;
afterEach(async () => {
  await test?.app.close();
  test = undefined;
});

describe("GET /v1/pool", () => {
  it("counts the pool by kind", async () => {
    test = await buildTestApp();
    seedPool(test.db, [
      { imdbId: "tt0000001", title: "One" },
      { imdbId: "tt0000002", title: "Two", kind: "series" },
    ]);
    const cookie = await signIn(test);
    const res = await test.app.inject({ url: "/lantern-api/v1/pool", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(poolInfoSchema.parse(res.json())).toMatchObject({ titles: 2, movies: 1, series: 1 });
  });

  it("strips a field the schema does not name, and a reply that breaks it is a 500 with no detail", async () => {
    const stub = (info: unknown) => ({
      info: () => info as never,
      get: () => undefined,
      getMany: () => new Map(),
      search: () => [],
    });
    test = await buildTestApp({
      pool: {
        ...stub({ titles: 1, movies: 1, series: 0, importedAt: null, minVotes: null, internalPath: "/secret" }),
      },
    });
    const cookie = await signIn(test);
    const res = await test.app.inject({ url: "/lantern-api/v1/pool", headers: { cookie } });
    expect(res.json()).toEqual({ titles: 1, movies: 1, series: 0, importedAt: null, minVotes: null });
    await test.app.close();

    test = await buildTestApp({ pool: stub({ titles: "many" }) });
    const broken = await test.app.inject({
      url: "/lantern-api/v1/pool",
      headers: { cookie: await signIn(test) },
    });
    expect(broken.statusCode).toBe(500);
    expect(errorBodySchema.parse(broken.json())).toEqual({
      code: "internal",
      message: "Lantern hit an error; see its log",
    });
  });
});

describe("GET /v1/search, over titles as people type them", () => {
  let app: TestApp["app"];
  let cookie: string;
  let next = 1;
  const title = (name: string, year: number | null, votes: number, kind: "movie" | "series" = "movie") => ({
    imdbId: `tt${String(next++).padStart(7, "0")}`,
    title: name,
    year,
    votes,
    kind,
  });

  async function start(titles: ReturnType<typeof title>[]) {
    test = await buildTestApp();
    seedPool(test.db, titles);
    app = test.app;
    cookie = await signIn(test);
  }

  async function search(q: string, kind = ""): Promise<string[]> {
    const url = `/lantern-api/v1/search?${new URLSearchParams({ q, ...(kind && { kind }) }).toString()}`;
    const res = await app.inject({ url, headers: { cookie } });
    return res.json<SearchResponse>().results.map(({ title: found }) => `${found.title} (${found.year})`);
  }

  const POOL = [
    title("Spider-Man", 2002, 900_000),
    title("X-Men", 2000, 650_000),
    title("WALL·E", 2008, 1_200_000),
    title("M*A*S*H", 1970, 80_000),
    title("M*A*S*H", 1972, 70_000, "series"),
    title("Schindler's List", 1993, 1_500_000),
    title("Ocean's Eleven", 2001, 620_000),
    title("Don't Look Up", 2021, 600_000),
    title("It's a Wonderful Life", 1946, 520_000),
    title("Dune", 1984, 190_000),
    title("Dune", 2021, 850_000),
    title("2012", 2009, 400_000),
    title("Argo", 2012, 640_000),
    title("Blade Runner", 1982, 830_000),
    title("Blade Runner 2049", 2017, 680_000),
    title("Hero", 2002, 190_000),
    title("The Rose", 1979, 250_000),
    title("Lost Reels", null, 2_000),
  ];

  const MASH = ["M*A*S*H (1970)", "M*A*S*H (1972)"];
  const DUNES = ["Dune (2021)", "Dune (1984)"];
  const CASES: [query: string, found: string[]][] = [
    ["spiderman", ["Spider-Man (2002)"]],
    ["spider-man", ["Spider-Man (2002)"]],
    ["spider man", ["Spider-Man (2002)"]],
    ["xmen", ["X-Men (2000)"]],
    ["X-Men", ["X-Men (2000)"]],
    ["walle", ["WALL·E (2008)"]],
    ["WALL-E", ["WALL·E (2008)"]],
    ["mash", MASH],
    ["M*A*S*H", MASH],
    ["schindlers list", ["Schindler's List (1993)"]],
    ["Schindler's List", ["Schindler's List (1993)"]],
    ["Schindler’s List", ["Schindler's List (1993)"]],
    ["oceans eleven", ["Ocean's Eleven (2001)"]],
    ["ocean's eleven", ["Ocean's Eleven (2001)"]],
    ["dont look up", ["Don't Look Up (2021)"]],
    ["don't look up", ["Don't Look Up (2021)"]],
    ["its a wonderful life", ["It's a Wonderful Life (1946)"]],
    ["it's a wonderful life", ["It's a Wonderful Life (1946)"]],
    ["dune", DUNES],
    ["dune 2021", ["Dune (2021)"]],
    ["dune (1984)", ["Dune (1984)"]],
    ["dune 1999", []],
    ["1984 dune", []],
    ["mash 1972", ["M*A*S*H (1972)"]],
    ["2012", ["2012 (2009)"]],
    ["2012 2009", ["2012 (2009)"]],
    ["blade runner", ["Blade Runner (1982)", "Blade Runner 2049 (2017)"]],
    ["blade runner 2049", ["Blade Runner 2049 (2017)"]],
    ["blade runner 2017", ["Blade Runner 2049 (2017)"]],
    ["hero", ["Hero (2002)", "The Rose (1979)"]],
    ["%", []],
    ["_", []],
    ["dune %", DUNES],
    ["dune_2021", ["Dune (2021)"]],
  ];

  it("finds every one of these", async () => {
    await start(POOL);
    const found: typeof CASES = [];
    for (const [query] of CASES) found.push([query, await search(query)]);
    expect(found).toEqual(CASES);
  });

  it("puts a match across a gap or by year after the ones by whole words, whatever their votes", async () => {
    await start([
      title("Iron Man", 2008, 1_000),
      title("Iron Man 2", 2010, 2_000),
      title("The Man in the Iron Mask", 1998, 3_000),
      title("A Man of Iron", 1981, 4_000),
      title("Cairo Nights of a Man", 1950, 5_000),
      title("I, Ronald: Batman", 1960, 6_000),
    ]);
    expect(await search("iron man")).toEqual([
      "Iron Man (2008)",
      "Iron Man 2 (2010)",
      "A Man of Iron (1981)",
      "The Man in the Iron Mask (1998)",
      "I, Ronald: Batman (1960)",
      "Cairo Nights of a Man (1950)",
    ]);
    expect(await search("iron man 1981")).toEqual(["A Man of Iron (1981)"]);
  });

  it("keeps to the kind when a year is typed", async () => {
    await start(POOL);
    expect(await search("mash", "series")).toEqual(["M*A*S*H (1972)"]);
    expect(await search("mash 1970", "series")).toEqual([]);
    expect(await search("mash 1970", "movie")).toEqual(["M*A*S*H (1970)"]);
  });
});

describe("GET /v1/search, by the original name", () => {
  let app: TestApp["app"];
  let cookie: string;

  async function start(titles: Parameters<typeof seedPool>[1]) {
    test = await buildTestApp();
    seedPool(test.db, titles);
    app = test.app;
    cookie = await signIn(test);
  }

  async function search(q: string, kind = ""): Promise<string[]> {
    const url = `/lantern-api/v1/search?${new URLSearchParams({ q, ...(kind && { kind }) }).toString()}`;
    const res = await app.inject({ url, headers: { cookie } });
    return res.json<SearchResponse>().results.map(({ title }) => `${title.title} (${title.year})`);
  }

  const BEAUTIFUL = {
    imdbId: "tt0000001",
    title: "Life Is Beautiful",
    original: "La vita è bella",
    year: 1997,
  };
  const INN = { imdbId: "tt0000002", title: "The Inn", original: "L'Auberge", year: 2002, kind: "series" as const };

  it("finds a title by it, with or without accents, and answers with the shown name only", async () => {
    await start([BEAUTIFUL, INN]);
    for (const q of ["la vita è bella", "la vita e bella", "vita bella", "La vita è bella 1997"])
      expect(await search(q)).toEqual(["Life Is Beautiful (1997)"]);
    expect(await search("lauberge")).toEqual(["The Inn (2002)"]);
    expect(await search("la vita 1998")).toEqual([]);
    const res = await app.inject({ url: "/lantern-api/v1/search?q=vita", headers: { cookie } });
    expect(res.body).not.toContain("vita");
  });

  it("does not collect the words from both names", async () => {
    await start([BEAUTIFUL]);
    expect(await search("life vita")).toEqual([]);
    expect(await search("beautiful bella")).toEqual([]);
    expect(await search("bella beautiful 1997")).toEqual([]);
  });

  it("still keeps to the kind", async () => {
    await start([BEAUTIFUL, INN]);
    expect(await search("vita", "series")).toEqual([]);
    expect(await search("auberge", "series")).toEqual(["The Inn (2002)"]);
    expect(await search("auberge", "movie")).toEqual([]);
  });

  it("orders by the same steps in either name, each by votes", async () => {
    await start([
      { imdbId: "tt0000001", title: "Money Heist", original: "La casa de papel", votes: 500_000 },
      { imdbId: "tt0000002", title: "La casa de papel", votes: 1_000 },
      { imdbId: "tt0000003", title: "Paper Lives", original: "La casa de papel rosa", votes: 2_000 },
      { imdbId: "tt0000004", title: "Behind La casa de papel", votes: 900_000 },
      { imdbId: "tt0000005", title: "Old Film", original: "De papel casa la", votes: 800 },
    ]);
    expect(await search("la casa de papel")).toEqual([
      "Money Heist (2000)",
      "La casa de papel (2000)",
      "Paper Lives (2000)",
      "Behind La casa de papel (2000)",
      "Old Film (2000)",
    ]);
  });

  it("puts a name that holds the words before one found across a gap, in either name", async () => {
    await start([
      { imdbId: "tt0000001", title: "Cairo Nights", original: "Iron Man", votes: 9_000 },
      { imdbId: "tt0000002", title: "Quiet Field", original: "The Ironman", votes: 1_000 },
    ]);
    expect(await search("ironman")).toEqual(["Quiet Field (2000)", "Cairo Nights (2000)"]);
  });
});
