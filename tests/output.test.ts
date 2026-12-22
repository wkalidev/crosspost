import { mkdtemp, readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parsePost } from "../src/frontmatter.js";
import { FILES, readVariant, summaryText, writeVariants } from "../src/output.js";
import { buildVariants } from "../src/variants.js";
import { parseThread } from "../src/x.js";

const post = parsePost(readFileSync("posts/usdc-fake-liquidity.md", "utf8"), "posts/usdc-fake-liquidity.md");
const variants = buildVariants({ post, url: post.meta.canonical_url });

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "crosspost-out-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("writeVariants", () => {
  it("writes every file to out/<slug>/ and they read back intact", async () => {
    const { dir: target } = await writeVariants(post.slug, variants, { outDir: dir });
    expect(target).toBe(path.join(dir, "usdc-fake-liquidity"));
    for (const file of Object.values(FILES)) {
      expect((await readFile(path.join(target, file), "utf8")).length).toBeGreaterThan(0);
    }
    expect(parseThread(await readVariant(post.slug, "x", dir))).toEqual(variants.xThread);
    expect(JSON.parse(await readVariant(post.slug, "ailounge", dir))).toEqual(variants.ship);
  });

  it("explains how to fix a missing variant", async () => {
    await expect(readVariant("missing", "linkedin", dir)).rejects.toMatchObject({
      message: expect.stringContaining('No linkedin variant for "missing"'),
      hint: "Run crosspost variants posts/missing.md first.",
    });
  });
});

describe("summaryText", () => {
  it("lists the counts of each file", () => {
    const text = summaryText(post.slug, variants, "rules");
    expect(text).toContain(`x-thread.txt         ${variants.xThread.length} tweets`);
    expect(text).toContain(`linkedin-post.txt    ${variants.linkedinPost.length} chars`);
    expect(text).toMatch(/description \d+\/500 chars/);
  });
});
