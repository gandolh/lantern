import { errorBodySchema } from "@lantern/shared";
import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { createOmdbClient } from "../features/sources/index.js";
import { immediateQueue } from "../testing/sources.js";
import { buildTestApp } from "../testing.js";

let app: FastifyInstance | undefined;
let lines: string[] = [];

afterEach(async () => {
  await app?.close();
  app = undefined;
  lines = [];
});

async function loggedApp(): Promise<FastifyInstance> {
  app = (await buildTestApp({ logger: { level: "info", stream: { write: (line: string) => lines.push(line) } } })).app;
  return app;
}

interface Line {
  msg: string;
  method?: string;
  path?: string;
  err?: { message: string; stack: string };
}

const unhandled = (): Line | undefined =>
  lines.map((line) => JSON.parse(line) as Line).find((line) => line.msg === "unhandled error");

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
