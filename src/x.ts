import { CliError } from "./errors.js";

/** X's limit for one post on a free account. */
export const TWEET_LIMIT = 280;
/** Every link counts as this many characters, whatever its real length (t.co). */
export const URL_WEIGHT = 23;
export const THREAD_MIN = 5;
export const THREAD_MAX = 8;

// Bare domains X turns into links, e.g. "check.wkalidev.com". A short TLD list
// keeps "e.g." or "node.js" from being counted as URLs.
const TLDS = "com|org|net|io|dev|ai|co|app|xyz|me|sh|so|to|gg|ly|tv|fm|be|tech|site|page|link|info|blog";
const URL_RE = new RegExp(
  String.raw`\bhttps?:\/\/[^\s<>"]+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:${TLDS})\b(?:\/[^\s<>"]*)?`,
  "gi",
);
const TRAILING_PUNCTUATION = /[.,!?;:'")\]]+$/;

/** All links in a piece of text, as X would detect them. */
export function findUrls(text: string): string[] {
  return (text.match(URL_RE) ?? []).map((u) => u.replace(TRAILING_PUNCTUATION, ""));
}

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** twitter-text v3 weights: Latin and common punctuation count 1, the rest 2. */
function codePointWeight(cp: number): number {
  if (cp <= 0x10ff) return 1;
  if (cp >= 0x2000 && cp <= 0x200d) return 1;
  if (cp >= 0x2010 && cp <= 0x201f) return 1;
  if (cp >= 0x2032 && cp <= 0x2037) return 1;
  return 2;
}

function textWeight(text: string): number {
  let total = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (EMOJI.test(segment)) {
      total += 2; // one emoji, even a ZWJ family or a flag, counts as 2
      continue;
    }
    for (const ch of segment) total += codePointWeight(ch.codePointAt(0)!);
  }
  return total;
}

/** Length of a post the way X counts it: every URL is 23, emoji are 2. */
export function tweetLength(text: string): number {
  const normalized = text.normalize("NFC");
  let total = 0;
  let last = 0;
  for (const match of normalized.matchAll(URL_RE)) {
    const url = match[0].replace(TRAILING_PUNCTUATION, "");
    total += textWeight(normalized.slice(last, match.index)) + URL_WEIGHT;
    last = match.index + url.length;
  }
  return total + textWeight(normalized.slice(last));
}

/**
 * Cut text so it fits in `max` X characters, at a word boundary, adding "…".
 * Links are never cut in half.
 */
export function fitTweet(text: string, max = TWEET_LIMIT): string {
  const clean = text.replace(/[ \t]+/g, " ").trim();
  if (tweetLength(clean) <= max) return clean;
  const words = clean.split(" ");
  while (words.length > 1) {
    words.pop();
    const candidate = words.join(" ").replace(/[\s,;:–—-]+$/, "") + "…";
    if (tweetLength(candidate) <= max) return candidate;
  }
  // A single giant word: cut by grapheme.
  let out = "";
  for (const { segment } of segmenter.segment(clean)) {
    if (tweetLength(out + segment + "…") > max) break;
    out += segment;
  }
  return out + "…";
}

/** Add thread numbers: the first post is the hook, then "2/", "3/"… */
export function numberThread(posts: string[]): string[] {
  return posts.map((p, i) => (i === 0 ? p : `${i + 1}/ ${p}`));
}

export class ThreadError extends CliError {}

/** Throw unless the thread has 5–8 posts and every post is ≤ 280. */
export function assertThread(posts: string[]): void {
  const problems: string[] = [];
  if (posts.length < THREAD_MIN || posts.length > THREAD_MAX) {
    problems.push(`the thread has ${posts.length} posts, it needs ${THREAD_MIN} to ${THREAD_MAX}`);
  }
  posts.forEach((p, i) => {
    const len = tweetLength(p);
    if (len > TWEET_LIMIT) problems.push(`post ${i + 1} is ${len} characters (limit ${TWEET_LIMIT})`);
    if (p.trim().length === 0) problems.push(`post ${i + 1} is empty`);
  });
  if (problems.length) {
    throw new ThreadError(
      `X thread is not valid:\n${problems.map((p) => `  • ${p}`).join("\n")}`,
      "Shorten the post body or the headings, then run crosspost variants again.",
    );
  }
}

export const THREAD_SEPARATOR = "\n\n---\n\n";

export function formatThread(posts: string[]): string {
  return posts.join(THREAD_SEPARATOR) + "\n";
}

export function parseThread(text: string): string[] {
  return text.split(THREAD_SEPARATOR).map((p) => p.trim()).filter(Boolean);
}
