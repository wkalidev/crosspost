import { describe, expect, it } from "vitest";
import {
  bannedPhrasesIn,
  checkGenerated,
  extractNumbers,
  newLinks,
  newNumbers,
  newProperNouns,
} from "../src/validators.js";

const source =
  "USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake. It fell to $297.7M. " +
  "Telegram allows 4,096 characters. See https://check.wkalidev.com and github.com/wkalidev/repo.";

describe("extractNumbers", () => {
  it("normalizes separators, decimals and units", () => {
    expect([...extractNumbers("$56.88B, 4,096 chars, 99.880%, 0.5 and 20")]).toEqual([
      "56.88",
      "4096",
      "99.88",
      "0.5",
      "20",
    ]);
  });

  it("ignores thread numbers and digits inside links", () => {
    expect([...extractNumbers("2/ the pools\n3/ see https://x.io/a1b2/3")]).toEqual([]);
  });
});

describe("newNumbers", () => {
  it("accepts numbers that are written differently but mean the same", () => {
    expect(newNumbers("USDC: $56.88B, 19/20 fake, 4096 chars", source)).toEqual([]);
  });

  it("flags invented numbers", () => {
    expect(newNumbers("190x more, 95% of pools, 19 fake", source)).toEqual(["190", "95"]);
  });

  it("flags rounded numbers as new", () => {
    expect(newNumbers("about $57B of liquidity", source)).toEqual(["57"]);
  });
});

describe("newLinks", () => {
  const allowed = ["https://dev.to/wkalidev/post-1"];
  it("allows links from the source, ignoring protocol, www and trailing slash", () => {
    expect(newLinks("read https://www.dev.to/wkalidev/post-1/ now", allowed)).toEqual([]);
  });
  it("flags links not in the source", () => {
    expect(newLinks("go to https://evil.example.com and bit.ly/x", allowed)).toEqual([
      "https://evil.example.com",
      "bit.ly/x",
    ]);
  });
});

describe("bannedPhrasesIn", () => {
  it("catches AI phrasing and '+' between words", () => {
    expect(bannedPhrasesIn("Let's dive in! This is a game-changer for AI+crypto.")).toEqual([
      "let's dive in",
      "dive in",
      "game-changer",
      '"+" between words',
    ]);
  });
  it("leaves normal text alone, including 10+", () => {
    expect(bannedPhrasesIn("I checked 10+ tokens and wrote it up.")).toEqual([]);
  });
});

describe("newProperNouns", () => {
  it("flags invented names and places", () => {
    expect(newProperNouns("Built by Alex in Paris for USDC holders.", source)).toEqual(["Alex", "Paris"]);
    expect(newProperNouns("3/ Then I met Sam.", source)).toEqual(["Sam"]);
  });
  it("knows a name that only appears with 's in the source", () => {
    expect(newProperNouns("it matched GeckoTerminal", "matched GeckoTerminal's page")).toEqual([]);
  });

  it("ignores sentence starters and words from the source", () => {
    expect(newProperNouns("The pools were fake. Telegram has a limit. When USDC fell.", source)).toEqual([]);
  });
});

describe("checkGenerated", () => {
  it("passes faithful text", () => {
    expect(
      checkGenerated("19 of the top 20 USDC pools were fake. Details: https://check.wkalidev.com", {
        text: source,
        urls: [],
      }),
    ).toEqual([]);
  });

  it("lists every problem", () => {
    const problems = checkGenerated("Unlock 3x gains with Bob at https://scam.io", { text: source, urls: [] });
    expect(problems).toEqual([
      "numbers not in the source: 3",
      "links not in the source: https://scam.io",
      "AI-sounding phrasing: unlock",
      "names not in the source: Bob",
    ]);
  });
});
