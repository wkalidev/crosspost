import { describe, expect, it } from "vitest";
import { outline, sentences, shortenCodeBlocks, stripInline, tablesToBullets } from "../src/markdown.js";
import { postStats } from "../src/stats.js";

describe("tablesToBullets", () => {
  it("turns a two-column table into bullets", () => {
    const md = [
      "Intro",
      "",
      "| Endpoint | Used for |",
      "| --- | --- |",
      "| `/tokens/{mint}` | Name, symbol |",
      "| `/pools` | Liquidity |",
      "",
      "After",
    ].join("\n");
    expect(tablesToBullets(md)).toBe(
      ["Intro", "", "- `/tokens/{mint}`: Name, symbol", "- `/pools`: Liquidity", "", "After"].join("\n"),
    );
  });

  it("labels values with headers when there are 3+ columns", () => {
    const md = "| Token | Before | After |\n|:--|--:|:-:|\n| USDC | $56.88B | $297.7M |";
    expect(tablesToBullets(md)).toBe("- USDC — Before: $56.88B; After: $297.7M");
  });

  it("handles tables without outer pipes and escaped pipes", () => {
    const md = "a | b\n--- | ---\nx \\| y | z";
    expect(tablesToBullets(md)).toBe("- x | y: z");
  });

  it("skips empty cells", () => {
    expect(tablesToBullets("| A | B | C |\n|---|---|---|\n| 1 |  | 3 |")).toBe("- 1 — C: 3");
  });

  it("leaves tables inside code fences alone", () => {
    const md = "```\n| a | b |\n| --- | --- |\n| 1 | 2 |\n```";
    expect(tablesToBullets(md)).toBe(md);
  });

  it("does not mistake a pipe line followed by a rule for a table", () => {
    expect(tablesToBullets("a | b\n---\nc")).toBe("a | b\n---\nc");
  });

  it("leaves text with a stray pipe alone", () => {
    const md = "this | that\nnext line";
    expect(tablesToBullets(md)).toBe(md);
  });
});

describe("shortenCodeBlocks", () => {
  it("keeps short blocks and trims long ones", () => {
    const long = Array.from({ length: 12 }, (_, i) => `line${i}`).join("\n");
    const md = `\`\`\`ts\n${long}\n\`\`\`\n\n\`\`\`\nshort\n\`\`\``;
    const out = shortenCodeBlocks(md, 3);
    expect(out).toBe("```ts\nline0\nline1\nline2\n… (9 more lines, see the full post)\n```\n\n```\nshort\n```");
  });
});

describe("stripInline", () => {
  it("removes inline markup but keeps the words", () => {
    expect(stripInline("**$56.88 billion** of [liquidity](https://x.y) in `code` and *this*")).toBe(
      "$56.88 billion of liquidity in code and this",
    );
  });
  it("keeps snake_case and math stars", () => {
    expect(stripInline("top_holders and 2 * 3")).toBe("top_holders and 2 * 3");
  });
});

describe("outline", () => {
  it("collects intro paragraphs and sections, skipping code and tables", () => {
    const md = [
      "First para.",
      "",
      "Second para",
      "on two lines.",
      "## One",
      "Body one.",
      "- a bullet",
      "```",
      "## not a heading",
      "```",
      "| a | b |",
      "|---|---|",
      "## Two",
      "Body two.",
    ].join("\n");
    expect(outline(md)).toEqual({
      intro: ["First para.", "Second para on two lines."],
      sections: [
        { heading: "One", paragraphs: ["Body one."], bullets: ["a bullet"] },
        { heading: "Two", paragraphs: ["Body two."], bullets: [] },
      ],
    });
  });
});

describe("sentences", () => {
  it("splits on end punctuation but not inside numbers", () => {
    expect(sentences("USDC had $56.88B. That is wrong! Why? e.g. this.")).toEqual([
      "USDC had $56.88B.",
      "That is wrong!",
      "Why?",
      "e.g. this.",
    ]);
  });
});

describe("postStats", () => {
  it("counts words outside code and gives at least one minute", () => {
    expect(postStats("# Title\n\nOne two three.\n\n```\nnot counted here\n```\n")).toEqual({
      words: 4,
      readingMinutes: 1,
    });
  });
});
