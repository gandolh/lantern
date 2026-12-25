import { errorBodySchema } from "@lantern/shared";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createOmdbClient } from "../features/sources/index.js";
import { immediateQueue } from "../testing/sources.js";
import { buildTestApp, seedPool, signIn, type TestApp } from "../testing.js";

let app: FastifyInstance | undefined;
let lines: string[] = [];

afterEach(async () => {
  await app?.close();
  app = undefined;
  lines = [];
});

async function loggedTestApp(): Promise<TestApp> {
  const built = await buildTestApp({
    logger: { level: "info", stream: { write: (line: string) => lines.push(line) } },
  });
  app = built.app;
  return built;
}

async function loggedApp(): Promise<FastifyInstance> {
  return (await loggedTestApp()).app;
}

interface Line {
  msg: string;
  req?: Record<string, unknown>;
  method?: string;
  path?: string;
  err?: { message: string; stack: string };
}

const logged = (msg: string): Line[] =>
  lines.map((line) => JSON.parse(line) as Line).filter((line) => line.msg === msg);

const unhandled = (): Line | undefined => logged("unhandled error")[0];

describe("an error nobody expected", () => {
  it("is logged with its message, stack, cause, method and path, and none of them reach the browser", async () => {
    const server = await loggedApp();
    server.get("/boom", () => {
      throw new Error("no such column: runtime", { cause: new Error("the schema is old") });
    });

    const res = await server.inject({ method: "GET", url: "/lantern-api/boom?q=a-private-search" });

    const line = unhandled();
    expect(line?.method).toBe("GET");
    expect(line?.path).toBe("/boom");
    expect(line?.err?.message).toContain("no such column: runtime");
    expect(line?.err?.message).toContain("the schema is old");
    expect(line?.err?.stack).toContain("errors.test.ts");
    expect(JSON.stringify(line)).not.toContain("a-private-search");

    expect(res.statusCode).toBe(500);
    expect(errorBodySchema.parse(res.json())).toEqual({
      code: "internal",
      message: "Lantern hit an error; see its log",
    });
    expect(res.body).not.toMatch(/column|schema|boom|errors\.test/);
  });

  it("never logs the OMDb key when a call to OMDb fails with its address in the message", async () => {
    const server = await loggedApp();
    const omdb = createOmdbClient({
      apiKey: "very-secret-key",
      queue: immediateQueue(),
      fetch: (input) => Promise.reject(new Error(`could not reach ${(input as URL).href}`)),
    });
    server.get("/boom", () => omdb.byImdbId("tt0111161"));

    await server.inject({ method: "GET", url: "/boom" });

    expect(unhandled()?.err?.message).toContain("unreachable");
    expect(lines.join("")).not.toContain("very-secret-key");
  });
});

describe("what a person typed", () => {
  it("is in no line that a search leaves, and the request line keeps its other fields", async () => {
    const built = await loggedTestApp();
    seedPool(built.db, [{ imdbId: "tt0000001", title: "The Wombat Letters" }]);
    const cookie = await signIn(built);
    lines = [];

    const origin = await built.app.listen({ host: "127.0.0.1", port: 0 });
    const res = await fetch(`${origin}/lantern-api/v1/search?q=wombat%20letters&kind=movie`, {
      headers: { cookie, "accept-version": "1.x" },
    });

    expect(await res.json()).toMatchObject({ results: [{ title: { imdbId: "tt0000001" } }] });
    expect(logged("incoming request").map((line) => line.req)).toEqual([
      {
        method: "GET",
        url: "/v1/search",
        version: "1.x",
        host: new URL(origin).host,
        remoteAddress: "127.0.0.1",
        remotePort: expect.any(Number) as number,
      },
    ]);
    expect(lines.join("")).not.toMatch(/wombat|letters|movie/i);
  });

  it("is in no line when the search is refused or the address has no route", async () => {
    const server = await loggedApp();

    const signedOut = await server.inject({ method: "GET", url: "/lantern-api/v1/search?q=wombat" });
    const nowhere = await server.inject({ method: "GET", url: "/lantern-api/nowhere?q=wombat" });

    expect([signedOut.statusCode, nowhere.statusCode]).toEqual([401, 404]);
    expect(logged("incoming request").map((line) => line.req?.["url"])).toEqual(["/v1/search", "/nowhere"]);
    expect(lines.join("")).not.toContain("wombat");
  });

  it("is in no line that a filtered page of a list leaves", async () => {
    const built = await loggedTestApp();
    const cookie = await signIn(built);
    lines = [];

    const res = await built.app.inject({
      method: "GET",
      url: "/lantern-api/v1/lists/ratings?rating=amazing&cursor=1700000000000.tt7654321",
      headers: { cookie },
    });

    expect(res.statusCode).toBe(200);
    expect(logged("incoming request").map((line) => line.req?.["url"])).toEqual(["/v1/lists/ratings"]);
    expect(lines.join("")).not.toMatch(/amazing|tt7654321/);
  });

  it("is in no line of a reply that fails its schema, which still names the method and the path", async () => {
    const server = await loggedApp();
    server.get("/wrong", { schema: { response: { 200: z.object({ count: z.number() }) } } }, () => ({
      count: "wombat in the reply",
    }));

    const res = await server.inject({ method: "GET", url: "/lantern-api/wrong?q=wombat" });

    expect(res.statusCode).toBe(500);
    const [line] = logged("a reply failed its response schema");
    expect(line).toMatchObject({ method: "GET", path: "/wrong", err: { code: "FST_ERR_RESPONSE_SERIALIZATION" } });
    expect(lines.join("")).not.toContain("wombat");
  });
});
