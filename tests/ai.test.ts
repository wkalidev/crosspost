import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { GROQ_URL, rewriteWithAi } from "../src/ai.js";
import { parsePost } from "../src/frontmatter.js";
import { buildVariants } from "../src/variants.js";

const post = parsePost(readFileSync("posts/usdc-fake-liquidity.md", "utf8"), "posts/usdc-fake-liquidity.md");
const ctx = { post, url: post.meta.canonical_url };
const draft = buildVariants(ctx);
const KEY = "gsk_test_secret";

const groq = (content: unknown, status = 200) =>
  vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status }),
  );

const goodThread = [
  "USDC showed $56.88B of liquidity on Solana. 19 of its top 20 pools were fake. 🧵",
  "Adding up the pools gave a number wrong by a factor of about 190. The raw data said so.",
  "The fix: leave out pools whose reserves are far above their 24h volume. USDC went to $297.7M.",
  "Missing data is not good news. A new token showed 0% holder concentration. The real figure was 99.88%.",
  "Rules decide, AI explains. The model never decides anything.",
];
const goodLinkedin =
  "USDC showed $56.88B of liquidity on Solana. 19 of its top 20 pools were fake.\n\n" +
  "I found out while building a token checker. Adding up the pools gave a number wrong by a factor of about 190. " +
  "Once I left out pools whose reserves are far above their 24h volume, USDC went to $297.7M, which matched GeckoTerminal.\n\n" +
  "A few things I'd do the same way again: list the ignored pools instead of hiding them, test on tokens you already know, " +
  "and treat missing data as unknown, never as zero. A new token once showed 0% holder concentration when the real figure was 99.88%.\n\n" +
  "And keep the AI away from the verdict. Rules decide, the model only explains.";

describe("rewriteWithAi", () => {
  it("uses validated AI text, then adds numbers, the link post and hashtags", async () => {
    const fetchImpl = groq({ thread: goodThread, linkedin_post: goodLinkedin });
    const out = await rewriteWithAi(ctx, draft, { apiKey: KEY, fetchImpl });

    expect(out.fallbacks).toEqual([]);
    expect(out.used).toEqual({ x: true, linkedin: true });
    expect(out.variants.xThread).toHaveLength(6);
    expect(out.variants.xThread[1]!.startsWith("2/ ")).toBe(true);
    expect(out.variants.xThread.at(-1)).toContain(post.meta.canonical_url);
    expect(out.variants.linkedinPost).toContain("#solana");

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GROQ_URL);
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`);
  });

  it("falls back when the model invents numbers or links", async () => {
    const bad = [...goodThread];
    bad[2] = "95% of pools were fake, see https://scam.example.com";
    const out = await rewriteWithAi(ctx, draft, {
      apiKey: KEY,
      fetchImpl: groq({ thread: bad, linkedin_post: goodLinkedin.replace("99.88%", "99%") }),
    });
    expect(out.used).toEqual({ x: false, linkedin: false });
    expect(out.variants.xThread).toEqual(draft.xThread);
    expect(out.variants.linkedinPost).toBe(draft.linkedinPost);
    expect(out.fallbacks[0]).toMatch(/numbers not in the source: 95.*links not in the source/);
    expect(out.fallbacks[1]).toMatch(/numbers not in the source: 99$/);
  });

  it("falls back when a post is over 280 or the LinkedIn post is too short", async () => {
    const long = [...goodThread];
    long[1] = "fake pools ".repeat(30);
    const out = await rewriteWithAi(ctx, draft, { apiKey: KEY, fetchImpl: groq({ thread: long, linkedin_post: "Too short." }) });
    expect(out.used).toEqual({ x: false, linkedin: false });
    expect(out.fallbacks[0]).toMatch(/post 2 is \d+ characters/);
    expect(out.fallbacks[1]).toMatch(/needs 600–1200/);
  });

  it("falls back on AI phrasing", async () => {
    const out = await rewriteWithAi(ctx, draft, {
      apiKey: KEY,
      fetchImpl: groq({ thread: ["Let's dive in! " + goodThread[0], ...goodThread.slice(1)], linkedin_post: goodLinkedin }),
    });
    expect(out.used.x).toBe(false);
    expect(out.used.linkedin).toBe(true);
  });

  it("keeps everything rule-based when Groq fails, without leaking the key", async () => {
    const out = await rewriteWithAi(ctx, draft, { apiKey: KEY, fetchImpl: groq({}, 401) });
    expect(out.variants).toEqual(draft);
    expect(out.fallbacks).toEqual(["AI rewrite skipped: Groq rejected GROQ_API_KEY (401)"]);
    expect(out.fallbacks.join(" ")).not.toContain(KEY);
  });

  it("rejects answers with the wrong shape", async () => {
    const out = await rewriteWithAi(ctx, draft, { apiKey: KEY, fetchImpl: groq({ tweets: [] }) });
    expect(out.fallbacks[0]).toContain("expected shape");
  });
});
