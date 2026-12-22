import { describe, expect, it } from "vitest";
import {
  assertThread,
  findUrls,
  fitTweet,
  formatThread,
  numberThread,
  parseThread,
  ThreadError,
  tweetLength,
} from "../src/x.js";

describe("tweetLength", () => {
  it("counts plain ASCII one per character", () => {
    expect(tweetLength("hello")).toBe(5);
    expect(tweetLength("a".repeat(280))).toBe(280);
  });

  it("counts every URL as 23, whatever its length", () => {
    expect(tweetLength("https://x.co")).toBe(23);
    expect(tweetLength(`see https://example.com/${"a".repeat(200)}`)).toBe(4 + 23);
    expect(tweetLength("a https://a.io b https://b.io")).toBe(2 + 23 + 3 + 23);
  });

  it("counts bare domains as links and keeps trailing punctuation", () => {
    expect(findUrls("Try check.wkalidev.com. Also https://dev.to/x).")).toEqual([
      "check.wkalidev.com",
      "https://dev.to/x",
    ]);
    expect(tweetLength("check.wkalidev.com.")).toBe(24);
  });

  it("does not treat numbers or e.g. as links", () => {
    expect(findUrls("$56.88B, e.g. node.js and v1.2.3")).toEqual([]);
  });

  it("counts emoji as 2, including ZWJ sequences and flags", () => {
    expect(tweetLength("🧵")).toBe(2);
    expect(tweetLength("👨‍👩‍👧‍👦")).toBe(2);
    expect(tweetLength("🇫🇷")).toBe(2);
    expect(tweetLength("👍🏽")).toBe(2);
  });

  it("counts CJK as 2, dashes and curly quotes as 1, the ellipsis as 2", () => {
    expect(tweetLength("日本")).toBe(4);
    expect(tweetLength("“quote” — dash")).toBe(14);
    expect(tweetLength("…")).toBe(2);
  });

  it("handles the exact 280 edge with a URL and emoji", () => {
    const filler = "a".repeat(280 - 23 - 2 - 2);
    const t = `${filler} https://dev.to/wkalidev/very-long-slug-here 🧵`;
    expect(tweetLength(t)).toBe(280);
    expect(() => assertThread([t, t, t, t, t])).not.toThrow();
    expect(() => assertThread([t + "!", t, t, t, t])).toThrow(/post 1 is 281/);
  });
});

describe("fitTweet", () => {
  it("returns text that already fits untouched", () => {
    expect(fitTweet("short one")).toBe("short one");
  });

  it("cuts at a word boundary with an ellipsis", () => {
    const out = fitTweet("one two three four five", 12);
    expect(out).toBe("one two…");
    expect(tweetLength(out)).toBeLessThanOrEqual(12);
  });

  it("never splits a URL and stays within the limit", () => {
    const text = `${"word ".repeat(60)}https://example.com/path`;
    const out = fitTweet(text);
    expect(tweetLength(out)).toBeLessThanOrEqual(280);
    expect(out).not.toContain("https://exa…");
  });

  it("cuts a single long word by grapheme", () => {
    const out = fitTweet("x".repeat(300));
    expect(tweetLength(out)).toBe(280);
  });
});

describe("threads", () => {
  it("numbers every post after the hook", () => {
    expect(numberThread(["hook", "b", "c"])).toEqual(["hook", "2/ b", "3/ c"]);
  });

  it("requires 5 to 8 posts", () => {
    expect(() => assertThread(["a", "b", "c", "d"])).toThrow(ThreadError);
    expect(() => assertThread(Array(9).fill("x"))).toThrow(/needs 5 to 8/);
    expect(() => assertThread(Array(8).fill("x"))).not.toThrow();
  });

  it("rejects empty posts", () => {
    expect(() => assertThread(["a", "b", " ", "d", "e"])).toThrow(/post 3 is empty/);
  });

  it("round-trips through the file format", () => {
    const posts = ["one\nline two", "2/ b", "3/ c"];
    expect(parseThread(formatThread(posts))).toEqual(posts);
  });
});
