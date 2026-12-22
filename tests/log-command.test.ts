import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { formatLocalDate } from "../src/commands/log.js";
import { PostLog } from "../src/log.js";

const originalTz = process.env.TZ;
afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("formatLocalDate", () => {
  it("shows the stored UTC time in the local time zone", () => {
    process.env.TZ = "Asia/Tokyo"; // UTC+9, crosses midnight
    expect(formatLocalDate("2026-12-22T17:27:00.000Z")).toBe("2026-12-23 02:27");
    process.env.TZ = "America/New_York"; // UTC-5 in December
    expect(formatLocalDate("2026-12-22T17:27:00.000Z")).toBe("2026-12-22 12:27");
    process.env.TZ = "UTC";
    expect(formatLocalDate("2026-01-05T03:04:00.000Z")).toBe("2026-01-05 03:04");
  });

  it("leaves a value it can't read as it is", () => {
    expect(formatLocalDate("not a date")).toBe("not a date");
  });
});

describe("log file", () => {
  it("still stores dates in UTC", async () => {
    process.env.TZ = "Asia/Tokyo";
    const dir = await mkdtemp(path.join(tmpdir(), "crosspost-tz-"));
    try {
      const log = new PostLog(path.join(dir, "log.json"));
      await log.add({ file: "a.md", slug: "a", platform: "x", action: "generated" });
      const [entry] = JSON.parse(await readFile(log.file, "utf8")).entries;
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
