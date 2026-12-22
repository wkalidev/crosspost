import { describe, expect, it } from "vitest";
import { FrontMatterError, parsePost, slugFromFile } from "../src/frontmatter.js";

const post = (fm: string, body = "Hello world.\n") => `---\n${fm}\n---\n${body}`;

function problems(raw: string): string[] {
  try {
    parsePost(raw, "posts/x.md");
  } catch (err) {
    if (err instanceof FrontMatterError) return err.problems;
    throw err;
  }
  throw new Error("expected a FrontMatterError");
}

describe("parsePost", () => {
  it("parses a valid post and applies defaults", () => {
    const p = parsePost(post('title: "Hi"\ntags: [solana, ai]'), "posts/hello.md");
    expect(p.slug).toBe("hello");
    expect(p.meta.title).toBe("Hi");
    expect(p.meta.tags).toEqual(["solana", "ai"]);
    expect(p.meta.ai_assisted).toBe(false);
    expect(p.meta.links).toEqual({});
    expect(p.body).toBe("Hello world.\n");
  });

  it("reports a missing title", () => {
    expect(problems(post("tags: [ai]"))).toEqual(["title is missing"]);
  });

  it("reports an empty title", () => {
    expect(problems(post('title: "  "'))).toEqual(["title is missing"]);
  });

  it("reports more than 4 tags", () => {
    expect(problems(post("title: T\ntags: [a, b, c, d, e]"))).toEqual(["dev.to allows at most 4 tags"]);
  });

  it("rejects uppercase or dashed tags", () => {
    const [msg] = problems(post("title: T\ntags: [Solana]"));
    expect(msg).toContain('tag "Solana" must be lowercase');
    expect(problems(post("title: T\ntags: [web-dev]"))[0]).toContain("web-dev");
  });

  it("reports invalid URLs with the field name", () => {
    expect(problems(post("title: T\ncover_image: not-a-url"))).toEqual([
      "cover_image must be a full http(s) URL",
    ]);
    expect(problems(post("title: T\ncanonical_url: ftp://x.y/z"))).toEqual([
      "canonical_url must be a full http(s) URL",
    ]);
    expect(problems(post("title: T\nlinks:\n  site: nope"))[0]).toContain("each link must be a full http(s) URL");
  });

  it("collects several problems at once", () => {
    expect(problems(post("tags: [a, b, c, d, e]\nai_assisted: maybe"))).toHaveLength(3);
  });

  it("fails without front matter", () => {
    expect(problems("Just a body")).toEqual(["no front matter found (it must start with --- on line 1)"]);
  });

  it("fails on an empty body", () => {
    expect(problems(post("title: T", "\n\n"))).toEqual(["the post body is empty"]);
  });

  it("gives a friendly error for broken YAML", () => {
    expect(() => parsePost("---\ntitle: [oops\n---\nbody\n")).toThrow(/not valid YAML/);
  });
});

describe("slugFromFile", () => {
  it("strips folders and the extension", () => {
    expect(slugFromFile("posts/usdc-fake-liquidity.md")).toBe("usdc-fake-liquidity");
    expect(slugFromFile("C:\\posts\\a.mdx")).toBe("a");
  });
});
