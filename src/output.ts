import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CliError } from "./errors.js";
import type { Platform } from "./log.js";
import type { Variants } from "./variants.js";
import { formatThread, TWEET_LIMIT, tweetLength } from "./x.js";

export const OUT_DIR = "out";

export const FILES = {
  linkedinArticle: "linkedin-article.md",
  linkedinPost: "linkedin-post.txt",
  xThread: "x-thread.txt",
  ship: "ailounge-ship.json",
  summary: "summary.txt",
} as const;

/** What `crosspost copy <slug> <target>` puts on the clipboard. */
export const COPY_TARGETS = {
  x: FILES.xThread,
  linkedin: FILES.linkedinPost,
  "linkedin-article": FILES.linkedinArticle,
  ailounge: FILES.ship,
} as const;
export type CopyTarget = keyof typeof COPY_TARGETS;

export interface Counts {
  linkedinArticle: number;
  linkedinPost: number;
  tweets: number;
  longestTweet: number;
  shipDescription: number;
}

export function counts(v: Variants): Counts {
  return {
    linkedinArticle: v.linkedinArticle.length,
    linkedinPost: v.linkedinPost.length,
    tweets: v.xThread.length,
    longestTweet: Math.max(...v.xThread.map(tweetLength)),
    shipDescription: v.ship.description.length,
  };
}

const n = (x: number) => x.toLocaleString("en-US");

export function summaryText(slug: string, v: Variants, source: string): string {
  const c = counts(v);
  const rows: [string, string][] = [
    [FILES.linkedinArticle, `${n(c.linkedinArticle)} chars`],
    [FILES.linkedinPost, `${n(c.linkedinPost)} chars`],
    [FILES.xThread, `${c.tweets} tweets, longest ${c.longestTweet}/${TWEET_LIMIT} (URLs count as 23)`],
    [FILES.ship, `description ${c.shipDescription}/500 chars`],
  ];
  const width = Math.max(...rows.map(([f]) => f.length)) + 2;
  return [
    `crosspost summary for ${slug}`,
    `written by: ${source}`,
    "",
    ...rows.map(([f, d]) => f.padEnd(width) + d),
    "",
  ].join("\n");
}

export async function writeVariants(
  slug: string,
  v: Variants,
  { outDir = OUT_DIR, source = "rules" }: { outDir?: string; source?: string } = {},
): Promise<{ dir: string; files: Record<Exclude<Platform, "devto">, string> }> {
  const dir = path.join(outDir, slug);
  await mkdir(dir, { recursive: true });
  const write = (file: string, content: string) => writeFile(path.join(dir, file), content, "utf8");
  await Promise.all([
    write(FILES.linkedinArticle, v.linkedinArticle),
    write(FILES.linkedinPost, v.linkedinPost.trimEnd() + "\n"),
    write(FILES.xThread, formatThread(v.xThread)),
    write(FILES.ship, JSON.stringify(v.ship, null, 2) + "\n"),
    write(FILES.summary, summaryText(slug, v, source)),
  ]);
  return {
    dir,
    files: {
      linkedin: path.join(dir, FILES.linkedinPost),
      x: path.join(dir, FILES.xThread),
      ailounge: path.join(dir, FILES.ship),
    },
  };
}

export async function readVariant(slug: string, target: CopyTarget, outDir = OUT_DIR): Promise<string> {
  const file = path.join(outDir, slug, COPY_TARGETS[target]);
  try {
    return await readFile(file, "utf8");
  } catch {
    throw new CliError(`No ${target} variant for "${slug}" yet (${file})`, `Run crosspost variants posts/${slug}.md first.`);
  }
}
