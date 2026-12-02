import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPosterStore } from "./poster-store.js";

let scratch: string;
let dir: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "lantern-posters-"));
  dir = join(scratch, "posters");
});
afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

const pair = (thumb: number, normal: number) => ({
  thumb: Buffer.alloc(thumb, 1),
  normal: Buffer.alloc(normal, 2),
});

describe("the poster store", () => {
  it("writes a pair, reads each size back with an ETag, and removes both", () => {
    const store = createPosterStore({ dir });
    expect(store.usedBytes()).toBe(0);
    expect(store.get("tt1375666", "thumb")).toBeUndefined();

    expect(store.put("tt1375666", pair(10, 30))).toBe(true);
    expect(readdirSync(dir).sort()).toEqual(["tt1375666.normal.jpg", "tt1375666.thumb.jpg"]);
    const thumb = store.get("tt1375666", "thumb");
    expect(thumb?.bytes.equals(Buffer.alloc(10, 1))).toBe(true);
    expect(thumb?.etag).toMatch(/^"a-[0-9a-f]+"$/);
    expect(store.get("tt1375666", "normal")?.bytes.byteLength).toBe(30);
    expect(store.usedBytes()).toBe(40);

    store.remove("tt1375666");
    expect(readdirSync(dir)).toEqual([]);
    expect(store.get("tt1375666", "normal")).toBeUndefined();
    expect(store.usedBytes()).toBe(0);
    store.remove("tt1375666");
  });

  it("counts what an earlier run left, and a replaced pair once", () => {
    createPosterStore({ dir }).put("tt0111161", pair(5, 15));
    const store = createPosterStore({ dir });
    expect(store.usedBytes()).toBe(20);
    store.put("tt0111161", pair(6, 16));
    expect(store.usedBytes()).toBe(22);
  });

  it("writes nothing once the folder has reached its cap, and deletes nothing to make room", () => {
    const store = createPosterStore({ dir, capBytes: 50 });
    expect(store.put("tt0000001", pair(20, 30))).toBe(true);
    expect(store.usedBytes()).toBe(50);
    expect(store.put("tt0000002", pair(1, 1))).toBe(false);
    expect(readdirSync(dir).sort()).toEqual(["tt0000001.normal.jpg", "tt0000001.thumb.jpg"]);
    store.remove("tt0000001");
    expect(store.put("tt0000002", pair(1, 1))).toBe(true);
  });

  it("never reads a half-written file", () => {
    const store = createPosterStore({ dir });
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "tt1375666.thumb.jpg.3f9a1c.tmp"), Buffer.alloc(3));
    expect(store.get("tt1375666", "thumb")).toBeUndefined();

    mkdirSync(join(dir, "tt0111161.normal.jpg", "blocked"), { recursive: true });
    expect(() => store.put("tt0111161", pair(10, 30))).toThrow();
    expect(store.get("tt0111161", "thumb")).toBeUndefined();
    expect(readdirSync(dir).filter((name) => name.startsWith("tt0111161") && name.endsWith(".tmp"))).toEqual([]);
    expect(existsSync(join(dir, "tt0111161.thumb.jpg"))).toBe(false);
  });

  it("refuses anything but an IMDb id as a file name", () => {
    const store = createPosterStore({ dir });
    expect(() => store.get("../lantern", "thumb")).toThrow();
    expect(() => store.put("tt1/../../x", pair(1, 1))).toThrow();
  });
});
