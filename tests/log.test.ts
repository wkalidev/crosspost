import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PostLog } from "../src/log.js";

let dir: string;
let log: PostLog;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "crosspost-log-"));
  log = new PostLog(path.join(dir, "nested", "log.json"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("PostLog", () => {
  it("returns an empty history when there is no file", async () => {
    expect(await log.all()).toEqual([]);
  });

  it("creates the folder, stamps a date and keeps order", async () => {
    await log.add({ file: "a.md", slug: "a", platform: "devto", action: "created", id: 1 });
    await log.add({ file: "a.md", slug: "a", platform: "devto", action: "updated", id: 1, date: "2026-01-01T00:00:00.000Z" });
    const entries = await log.all();
    expect(entries.map((e) => e.action)).toEqual(["created", "updated"]);
    expect(Date.parse(entries[0]!.date)).not.toBeNaN();
    expect(entries[1]!.date).toBe("2026-01-01T00:00:00.000Z");
  });

  it("finds the latest dev.to entry for a slug only", async () => {
    await log.add({ file: "a.md", slug: "a", platform: "devto", action: "created", id: 1 });
    await log.add({ file: "a.md", slug: "a", platform: "x", action: "generated", url: "out/a/x-thread.txt" });
    await log.add({ file: "b.md", slug: "b", platform: "devto", action: "created", id: 2 });
    expect((await log.findDevto("a"))?.id).toBe(1);
    expect(await log.findDevto("c")).toBeUndefined();
  });
});
