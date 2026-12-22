import { findUrls } from "./x.js";

/** Phrases that read as machine-written. Matched case-insensitively. */
export const BANNED_PHRASES = [
  "in today's fast-paced world",
  "in today’s fast-paced world",
  "fast-paced world",
  "let's dive in",
  "let’s dive in",
  "dive in",
  "deep dive",
  "game-changer",
  "game changer",
  "unlock",
  "unleash",
  "delve",
  "revolutionize",
  "supercharge",
  "elevate your",
  "in the ever-evolving",
  "ever-evolving landscape",
  "it's worth noting",
  "buckle up",
] as const;

/** Strip thread numbers ("3/ ") so they are not mistaken for facts. */
const stripThreadNumbers = (text: string) => text.replace(/(^|\n)\s*\d+\/\s/g, "$1");

function withoutUrls(text: string): string {
  let out = text;
  for (const url of findUrls(text)) out = out.split(url).join(" ");
  return out;
}

/** Every number in a text, normalized: "4,096" → "4096", "$56.88B" → "56.88". */
export function extractNumbers(text: string): Set<string> {
  const found = new Set<string>();
  const clean = withoutUrls(stripThreadNumbers(text));
  for (const m of clean.matchAll(/\d+(?:[.,]\d+)*/g)) {
    let n = m[0];
    // "4,096" is a thousands separator; "1,2" is rare in English posts.
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n)) n = n.replace(/,/g, "");
    n = n.replace(/,/g, ".");
    if (n.includes(".")) n = n.replace(/0+$/, "").replace(/\.$/, "");
    found.add(n);
  }
  return found;
}

/** Numbers in `output` that never appear in `source`. */
export function newNumbers(output: string, source: string): string[] {
  const known = extractNumbers(source);
  return [...extractNumbers(output)].filter((n) => !known.has(n));
}

export function normalizeUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/[/#?]+$/, "")
    .replace(/^[^/]+/, (host) => host.toLowerCase());
}

/** Links in `output` that are not in the allowed set. */
export function newLinks(output: string, allowed: Iterable<string>): string[] {
  const known = new Set([...allowed].map(normalizeUrl));
  return findUrls(output).filter((u) => !known.has(normalizeUrl(u)));
}

export function bannedPhrasesIn(text: string): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = BANNED_PHRASES.filter((p) => lower.includes(p));
  // "AI+crypto", "speed + safety": a plus sign used as a conjunction.
  if (/\p{L}\s?\+\s?\p{L}/u.test(text)) hits.push('"+" between words');
  return [...new Set(hits)];
}

/**
 * Capitalized words in `output` that never appear in `source`. Catches
 * invented names, companies and places. The first word of a sentence (or of a
 * line, or after a colon) is skipped, since it is capitalized anyway.
 */
export function newProperNouns(output: string, source: string): string[] {
  const words = withoutUrls(source).toLowerCase().match(/[\p{L}][\p{L}\p{N}'’-]*/gu) ?? [];
  // "GeckoTerminal's" in the source makes "GeckoTerminal" known too.
  const known = new Set(words.flatMap((w) => [w, w.replace(/['’]s$/, "")]));
  const hits = new Set<string>();
  const text = withoutUrls(stripThreadNumbers(output));
  for (const m of text.matchAll(/[\p{Lu}][\p{L}\p{N}'’-]*/gu)) {
    const before = text.slice(0, m.index).replace(/["'“‘([*_#>\s-]+$/u, "");
    if (before === "" || /[.!?:…\n]$/u.test(before) || /\n\s*$/.test(text.slice(0, m.index))) continue;
    const word = m[0].replace(/['’]s$/, "");
    if (word === "I" || known.has(word.toLowerCase())) continue;
    hits.add(word);
  }
  return [...hits];
}

export interface SourceFacts {
  /** Everything the generated text may draw from: title, description, body. */
  text: string;
  /** Links the generated text may use. */
  urls: string[];
}

/** All the reasons a generated text can't be trusted. Empty means it passed. */
export function checkGenerated(output: string, source: SourceFacts): string[] {
  const problems: string[] = [];
  const nums = newNumbers(output, source.text);
  if (nums.length) problems.push(`numbers not in the source: ${nums.join(", ")}`);
  const links = newLinks(output, [...source.urls, ...findUrls(source.text)]);
  if (links.length) problems.push(`links not in the source: ${links.join(", ")}`);
  const phrases = bannedPhrasesIn(output);
  if (phrases.length) problems.push(`AI-sounding phrasing: ${phrases.join(", ")}`);
  const names = newProperNouns(output, source.text);
  if (names.length) problems.push(`names not in the source: ${names.join(", ")}`);
  return problems;
}
