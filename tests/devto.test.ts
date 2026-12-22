import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_NOTE, DevtoClient, toArticle, withAiNote } from "../src/devto.js";
import { CliError } from "../src/errors.js";
import { parsePost } from "../src/frontmatter.js";
import { PostLog } from "../src/log.js";
import { publishToDevto } from "../src/publish.js";

const KEY = "secret-key-123";
const raw = `---
title: "Hello"
description: "One line"
tags: [solana, ai]
cover_image: https://img.example.com/c.png
canonical_url: https://blog.example.com/hello
ai_assisted: true
---
Body text.
`;
const post = parsePost(raw, "posts/hello.md");

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

let dir: string;
let log: PostLog;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "crosspost-"));
  log = new PostLog(path.join(dir, "log.json"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("toArticle", () => {
  it("maps front matter to dev.to fields as a draft", () => {
    const a = toArticle(post, false);
    expect(a).toEqual({
      title: "Hello",
      body_markdown: withAiNote("Body text.\n"),
      published: false,
      tags: "solana,ai",
      description: "One line",
      main_image: "https://img.example.com/c.png",
      canonical_url: "https://blog.example.com/hello",
    });
  });

  it("adds the AI note once, and only when ai_assisted is true", () => {
    expect(withAiNote(withAiNote("x"))).toBe(withAiNote("x"));
    expect(toArticle(post, true).body_markdown.endsWith(`${AI_NOTE}\n`)).toBe(true);
    const plain = parsePost(raw.replace("ai_assisted: true", "ai_assisted: false"));
    expect(toArticle(plain, true).body_markdown).toBe("Body text.\n");
  });
});

describe("publishToDevto", () => {
  it("creates a draft with the right request, then logs it", async () => {
    const fetchImpl = vi.fn(async () => json(201, { id: 42, url: "https://dev.to/wkalidev/hello-1", published: false }));
    const client = new DevtoClient({ apiKey: KEY, fetchImpl });
    const result = await publishToDevto(post, { client, log });

    expect(result.action).toBe("created");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://dev.to/api/articles");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["api-key"]).toBe(KEY);
    expect(JSON.parse(init.body as string).article.published).toBe(false);
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const [entry] = await log.all();
    expect(entry).toMatchObject({ slug: "hello", platform: "devto", action: "created", id: 42, published: false });
  });

  it("updates with PUT when the post is already in the log", async () => {
    await log.add({ file: post.file, slug: "hello", platform: "devto", action: "created", id: 42 });
    const fetchImpl = vi.fn(async () => json(200, { id: 42, url: "https://dev.to/wkalidev/hello-1" }));
    const result = await publishToDevto(post, { client: new DevtoClient({ apiKey: KEY, fetchImpl }), log, publish: true });

    expect(result.action).toBe("updated");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://dev.to/api/articles/42");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string).article.published).toBe(true);
    expect(await log.all()).toHaveLength(2);
  });

  it("waits and retries once on 429", async () => {
    const wait = vi.fn(async () => {});
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(429, { error: "slow down" }, { "retry-after": "3" }))
      .mockResolvedValueOnce(json(201, { id: 7, url: "https://dev.to/x" }));
    const result = await publishToDevto(post, { client: new DevtoClient({ apiKey: KEY, fetchImpl, wait }), log });
    expect(wait).toHaveBeenCalledWith(3000);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result.article.id).toBe(7);
  });

  it("stops with a clear message after a second 429, and logs nothing", async () => {
    const fetchImpl = vi.fn(async () => json(429, {}));
    const client = new DevtoClient({ apiKey: KEY, fetchImpl, wait: async () => {} });
    await expect(publishToDevto(post, { client, log })).rejects.toThrow(/rate limiting/);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(await log.all()).toEqual([]);
  });

  it("explains auth errors without leaking the key", async () => {
    const fetchImpl = vi.fn(async () => json(401, { error: "unauthorized" }));
    const err = await publishToDevto(post, { client: new DevtoClient({ apiKey: KEY, fetchImpl }), log }).catch((e) => e);
    expect(err).toBeInstanceOf(CliError);
    expect(err.message).toContain("401");
    expect(err.hint).toContain("DEVTO_API_KEY");
    expect(`${err.message} ${err.hint}`).not.toContain(KEY);
  });

  it("surfaces 422 validation reasons", async () => {
    const fetchImpl = vi.fn(async () => json(422, { error: "Tag list exceeds the maximum of 4 tags" }));
    await expect(
      publishToDevto(post, { client: new DevtoClient({ apiKey: KEY, fetchImpl }), log }),
    ).rejects.toThrow("Tag list exceeds the maximum of 4 tags");
  });

  it("turns a timeout into a friendly error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    await expect(
      publishToDevto(post, { client: new DevtoClient({ apiKey: KEY, fetchImpl }), log }),
    ).rejects.toThrow("dev.to did not answer within 15 s");
  });

  it("refuses to start without a key", () => {
    expect(() => new DevtoClient({ apiKey: "" })).toThrow(/DEVTO_API_KEY is not set/);
  });
});
