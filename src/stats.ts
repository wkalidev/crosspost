import { plainText } from "./markdown.js";

export const WORDS_PER_MINUTE = 238;

export interface PostStats {
  words: number;
  readingMinutes: number;
}

export function postStats(body: string): PostStats {
  const words = plainText(body).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return { words, readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)) };
}
