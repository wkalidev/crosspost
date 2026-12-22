import { AI_NOTE } from "./devto.js";
import type { Post } from "./frontmatter.js";
import { outline, type Outline, type Section, sentences, shortenCodeBlocks, tablesToBullets } from "./markdown.js";
import { CliError } from "./errors.js";
import type { SourceFacts } from "./validators.js";
import { extractNumbers } from "./validators.js";
import { assertThread, fitTweet, numberThread, THREAD_MAX, THREAD_MIN, TWEET_LIMIT, tweetLength } from "./x.js";

export const LINKEDIN_MIN = 600;
export const LINKEDIN_MAX = 1200;
/** Grow short posts toward this length when the source has more to say. */
const LINKEDIN_TARGET = 750;
export const SHIP_DESCRIPTION_MAX = 500;

export interface VariantContext {
  post: Post;
  /** The canonical place to read the post: --url, the dev.to url from the log, or canonical_url. */
  url?: string;
}

export interface Ship {
  title: string;
  slug: string;
  type: "Product";
  built_with: string[];
  url: string | null;
  demo_url: string | null;
  description: string;
  tags: string[];
}

export interface Variants {
  linkedinArticle: string;
  linkedinPost: string;
  xThread: string[];
  ship: Ship;
}

const LINK_SECTIONS = /^(try it|links?|resources|references|further reading|where to find it)\b/i;

/** What generated text may use: the post's words and its links. */
export function sourceFacts({ post, url }: VariantContext): SourceFacts {
  const { meta } = post;
  return {
    text: [meta.title, meta.description ?? "", post.body].join("\n\n"),
    urls: [url, meta.canonical_url, meta.cover_image, ...Object.values(meta.links)].filter(
      (u): u is string => Boolean(u),
    ),
  };
}

/** Intro sentences, minus the ones that only repeat the title's numbers. */
function introSentences(post: Post, shape: Outline): string[] {
  const titleNumbers = extractNumbers(post.meta.title);
  return shape.intro.flatMap(sentences).filter((s) => {
    const nums = [...extractNumbers(s)];
    return !(nums.length > 0 && nums.every((n) => titleNumbers.has(n)));
  });
}

/** Add sentences while they fit in `budget` X characters. */
function packSentences(list: string[], budget: number, joiner = " "): string {
  let out = "";
  for (const s of list) {
    const next = out ? `${out}${joiner}${s}` : s;
    if (tweetLength(next) > budget) break;
    out = next;
  }
  return out || fitTweet(list[0] ?? "", budget);
}

function contentSections(shape: Outline): Section[] {
  return shape.sections.filter(
    (s) => !LINK_SECTIONS.test(s.heading) && (s.paragraphs.length > 0 || s.bullets.length > 0),
  );
}

function linkLines({ post, url }: VariantContext): string[] {
  const { links } = post.meta;
  const lines: string[] = [];
  if (url) lines.push(`Full write-up: ${url}`);
  const labels: Record<string, string> = { site: "Try it", demo: "Demo", repo: "Code", video: "Video" };
  for (const [key, value] of Object.entries(links)) {
    if (value === url) continue;
    lines.push(`${labels[key] ?? key[0]!.toUpperCase() + key.slice(1)}: ${value}`);
  }
  return lines;
}

// ---------------------------------------------------------------- X thread

export function buildXThread(ctx: VariantContext): string[] {
  const { post } = ctx;
  const shape = outline(post.body);
  const budgetFor = (index: number) => TWEET_LIMIT - (index === 0 ? 0 : `${index + 1}/ `.length);

  // 1. Hook: the title, then intro sentences that add something.
  const hookTail = " 🧵";
  const title = fitTweet(post.meta.title, budgetFor(0) - tweetLength(hookTail));
  const roomLeft = budgetFor(0) - tweetLength(`${title}\n\n${hookTail}`);
  const intro = roomLeft > 40 ? packSentences(introSentences(post, shape), roomLeft) : "";
  const hook = intro && tweetLength(`${title}\n\n${intro}${hookTail}`) <= budgetFor(0) ? `${title}\n\n${intro}${hookTail}` : `${title}${hookTail}`;

  // 2. Last post: the links. Built early so we know it fits.
  const links = linkLines(ctx);
  let closing = links.length ? links.join("\n") : "That's the whole story.";
  while (tweetLength(closing) > budgetFor(THREAD_MAX - 1) && links.length > 1) {
    links.pop();
    closing = links.join("\n");
  }

  // 3. Middle: one post per "## " section, heading first, then its opening sentences.
  const middle: string[] = [];
  for (const section of contentSections(shape)) {
    if (middle.length >= THREAD_MAX - 2) break;
    const index = middle.length + 1;
    const head = section.heading;
    const pool = [
      ...section.paragraphs.flatMap(sentences).filter((x) => !x.endsWith(":")),
      ...section.bullets.map((b) => `• ${b}`),
    ];
    const room = budgetFor(index) - tweetLength(`${head}\n\n`);
    const body = packSentences(pool, room, " ").replace(/ • /g, "\n• ");
    middle.push(fitTweet(`${head}\n\n${body}`, budgetFor(index)).replace(/^(.*)\n\n…$/, "$1"));
  }

  // 4. Too short? Use the remaining intro paragraphs.
  const spare = shape.intro.slice(1);
  while (middle.length < THREAD_MIN - 2 && spare.length) {
    middle.push(fitTweet(spare.shift()!, budgetFor(middle.length + 1)));
  }

  const thread = numberThread([hook, ...middle, closing]);
  if (thread.length < THREAD_MIN) {
    throw new CliError(
      `Not enough material for an X thread (${thread.length} posts, need ${THREAD_MIN})`,
      "Add a few ## sections to the post: each one becomes a post in the thread.",
    );
  }
  assertThread(thread);
  return thread;
}

// ---------------------------------------------------------------- LinkedIn

export function hashtags(post: Post, max = 4): string[] {
  const words = [...post.meta.tags, ...post.meta.built_with.map((b) => b.replace(/[^\p{L}\p{N}]/gu, ""))];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    const tag = w.toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(`#${w.replace(/[^\p{L}\p{N}]/gu, "")}`);
    if (out.length === max) break;
  }
  return out;
}

const TAKEAWAY = /^(lesson|tip|step|rule|mistake|takeaway|part)\s*\d*\s*[:.–—-]\s*/i;

/** Section headings as takeaways. "Lesson 1: x" headings win when there are any. */
export function takeaways(shape: Outline): string[] {
  const headings = contentSections(shape).map((s) => s.heading);
  const lessons = headings.filter((h) => TAKEAWAY.test(h));
  return (lessons.length >= 2 ? lessons : headings).map((h) => {
    const bare = h.replace(TAKEAWAY, "");
    return bare.charAt(0).toUpperCase() + bare.slice(1);
  });
}

/** Intro sentences grouped back into their paragraphs. */
function joinByParagraph(post: Post, shape: Outline, count: number): string {
  const kept = new Set(introSentences(post, shape).slice(0, count));
  return shape.intro
    .map((p) => sentences(p).filter((x) => kept.has(x)).join(" "))
    .filter(Boolean)
    .join("\n\n");
}

export function buildLinkedinPost(ctx: VariantContext): string {
  const { post, url } = ctx;
  const shape = outline(post.body);
  const intro = introSentences(post, shape);
  const points = takeaways(shape);
  const tags = hashtags(post).join(" ");
  const link = url ?? Object.values(post.meta.links)[0];

  const compose = (introCount: number, pointCount: number) => {
    const parts = [post.meta.title, joinByParagraph(post, shape, introCount)];
    if (pointCount > 0) {
      parts.push(["What I learned:", ...points.slice(0, pointCount).map((p) => `→ ${p}`)].join("\n"));
    }
    if (link) parts.push(`Full write-up: ${link}`);
    if (tags) parts.push(tags);
    return parts.filter(Boolean).join("\n\n");
  };

  // Start generous, then trim until it fits; grow if it's too thin.
  let introCount = Math.min(intro.length, 6);
  let pointCount = Math.min(points.length, 4);
  let text = compose(introCount, pointCount);
  while (text.length > LINKEDIN_MAX && (pointCount > 2 || introCount > 1)) {
    if (introCount > 1) introCount--;
    else pointCount--;
    text = compose(introCount, pointCount);
  }
  while (text.length < LINKEDIN_TARGET && (introCount < intro.length || pointCount < points.length)) {
    if (introCount < intro.length) introCount++;
    else pointCount++;
    const grown = compose(introCount, pointCount);
    if (grown.length > LINKEDIN_MAX) break;
    text = grown;
  }
  assertLinkedinPost(text);
  return text;
}

export function assertLinkedinPost(text: string): void {
  if (text.length < LINKEDIN_MIN || text.length > LINKEDIN_MAX) {
    throw new CliError(
      `LinkedIn post is ${text.length} characters, it needs ${LINKEDIN_MIN}–${LINKEDIN_MAX}`,
      text.length < LINKEDIN_MIN
        ? "Add a longer intro or more ## sections to the post."
        : "Shorten the intro paragraphs of the post.",
    );
  }
}

export function buildLinkedinArticle(ctx: VariantContext): string {
  const { post } = ctx;
  let body = post.body.replace(/^#\s+.+\n+/, ""); // the title goes on top below
  body = shortenCodeBlocks(tablesToBullets(body), 8).trimEnd();
  const lines = linkLines(ctx).map((l) => `- ${l}`);
  const parts = [`# ${post.meta.title}`, body];
  if (lines.length) parts.push(`## Links\n\n${lines.join("\n")}`);
  if (post.meta.ai_assisted) parts.push(AI_NOTE);
  return parts.join("\n\n") + "\n";
}

// ---------------------------------------------------------------- AI Lounge

function cutAtSentence(list: string[], max: number): string {
  let out = "";
  for (const s of list) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const first = list[0] ?? "";
  return first.length <= max ? first : first.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
}

export function buildShip(ctx: VariantContext): Ship {
  const { post, url } = ctx;
  const { meta } = post;
  const shape = outline(post.body);
  const pool = [...(meta.description ? sentences(meta.description) : []), ...introSentences(post, shape)];
  const site = meta.links.site ?? meta.links.app ?? url ?? null;
  return {
    title: meta.product ?? meta.title,
    slug: post.slug,
    type: "Product",
    built_with: meta.built_with,
    url: site,
    demo_url: meta.links.demo ?? meta.links.video ?? site,
    description: cutAtSentence(pool, SHIP_DESCRIPTION_MAX),
    tags: meta.tags,
  };
}

export function buildVariants(ctx: VariantContext): Variants {
  return {
    linkedinArticle: buildLinkedinArticle(ctx),
    linkedinPost: buildLinkedinPost(ctx),
    xThread: buildXThread(ctx),
    ship: buildShip(ctx),
  };
}
