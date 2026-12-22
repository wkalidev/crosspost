import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_NOTE } from "../src/devto.js";
import { parsePost } from "../src/frontmatter.js";
import { outline } from "../src/markdown.js";
import { checkGenerated } from "../src/validators.js";
import {
  buildLinkedinArticle,
  buildLinkedinPost,
  buildShip,
  buildXThread,
  hashtags,
  LINKEDIN_MAX,
  LINKEDIN_MIN,
  SHIP_DESCRIPTION_MAX,
  sourceFacts,
  takeaways,
} from "../src/variants.js";
import { TWEET_LIMIT, tweetLength } from "../src/x.js";

const sample = parsePost(readFileSync("posts/usdc-fake-liquidity.md", "utf8"), "posts/usdc-fake-liquidity.md");
const url = "https://dev.to/wkalidev/usdc-showed-5688b-of-liquidity-19-of-its-top-20-pools-were-fake-1dnc";
const ctx = { post: sample, url };

describe("X thread from the sample post", () => {
  const thread = buildXThread(ctx);

  it("has 5 to 8 posts, all within 280 with URLs counted as 23", () => {
    expect(thread.length).toBeGreaterThanOrEqual(5);
    expect(thread.length).toBeLessThanOrEqual(8);
    for (const t of thread) expect(tweetLength(t)).toBeLessThanOrEqual(TWEET_LIMIT);
  });

  it("opens with the title, numbers the rest and ends with the link", () => {
    expect(thread[0]!.startsWith(sample.meta.title)).toBe(true);
    thread.slice(1).forEach((t, i) => expect(t.startsWith(`${i + 2}/ `)).toBe(true));
    expect(thread.at(-1)).toContain(url);
  });

  it("keeps numbers exactly as written and invents nothing", () => {
    expect(thread.join(" ")).toContain("$56.88B");
    expect(checkGenerated(thread.join("\n\n"), sourceFacts(ctx))).toEqual([]);
  });
});

describe("LinkedIn post", () => {
  const text = buildLinkedinPost(ctx);
  it("is 600–1,200 characters with the link and 3–4 hashtags", () => {
    expect(text.length).toBeGreaterThanOrEqual(LINKEDIN_MIN);
    expect(text.length).toBeLessThanOrEqual(LINKEDIN_MAX);
    expect(text).toContain(url);
    const tags = text.match(/#\w+/g) ?? [];
    expect(tags.length).toBeGreaterThanOrEqual(3);
    expect(tags.length).toBeLessThanOrEqual(4);
  });
  it("uses the lessons as takeaways and stays faithful", () => {
    expect(text).toContain("→ Missing data is not good news");
    expect(checkGenerated(text, sourceFacts(ctx))).toEqual([]);
  });
});

describe("LinkedIn article", () => {
  const article = buildLinkedinArticle(ctx);
  it("has no tables, keeps headings and ends with links and the AI note", () => {
    expect(article.startsWith(`# ${sample.meta.title}\n`)).toBe(true);
    expect(article).not.toMatch(/^\|.*\|$/m);
    expect(article).toContain("- `/onchain/networks/solana/new_pools`: The \"Fresh pool\" button");
    expect(article).toContain("## Lesson 1: the sum of the pools is not the liquidity");
    expect(article).toContain(`- Full write-up: ${url}`);
    expect(article.trimEnd().endsWith(AI_NOTE)).toBe(true);
  });
});

describe("AI Lounge ship", () => {
  const ship = buildShip(ctx);
  it("fills every field and keeps the description under 500", () => {
    expect(ship).toMatchObject({
      title: "Stay Safe Token Check",
      slug: "usdc-fake-liquidity",
      type: "Product",
      url: "https://check.wkalidev.com",
      demo_url: "https://youtu.be/_kqTK9ckdGI",
      tags: ["solana", "coingecko", "security", "ai"],
    });
    expect(ship.built_with).toContain("CoinGecko API");
    expect(ship.description.length).toBeGreaterThan(50);
    expect(ship.description.length).toBeLessThanOrEqual(SHIP_DESCRIPTION_MAX);
  });
});

describe("small posts", () => {
  const tiny = (body: string, extra = "") =>
    parsePost(`---\ntitle: "A tiny post"\ntags: [a, b, c]${extra}\n---\n${body}`, "posts/tiny.md");

  it("refuses to build a thread with too little material", () => {
    expect(() => buildXThread({ post: tiny("Just one line.\n") })).toThrow(/Not enough material/);
  });

  it("builds a thread from sections and fails loudly on a short LinkedIn post", () => {
    const body = ["Intro one.", "", "## A", "Alpha.", "## B", "Beta.", "## C", "Gamma."].join("\n");
    const post = tiny(body);
    expect(buildXThread({ post, url: "https://dev.to/x" })).toHaveLength(5);
    expect(() => buildLinkedinPost({ post, url: "https://dev.to/x" })).toThrow(/needs 600–1200/);
  });

  it("falls back to a product-less ship title and site-less urls", () => {
    const ship = buildShip({ post: tiny("Hello there."), url: "https://dev.to/x" });
    expect(ship.title).toBe("A tiny post");
    expect(ship.url).toBe("https://dev.to/x");
  });
});

describe("helpers", () => {
  it("makes hashtags from tags then built_with, without duplicates", () => {
    const post = parsePost('---\ntitle: T\ntags: [ai, ai2]\nbuilt_with: ["Next.js", "AI"]\n---\nx\n');
    expect(hashtags(post)).toEqual(["#ai", "#ai2", "#Nextjs"]);
  });

  it("strips 'Lesson N:' from takeaways only when there are lessons", () => {
    expect(takeaways(outline("## Lesson 1: one\nx\n## Lesson 2 - two\ny\n## Other\nz"))).toEqual(["One", "Two"]);
    expect(takeaways(outline("## Setup\nx\n## Try it\ny"))).toEqual(["Setup"]);
  });
});
