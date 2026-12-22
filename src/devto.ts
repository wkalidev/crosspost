import { z } from "zod";
import { CliError } from "./errors.js";
import type { Post } from "./frontmatter.js";
import { type FetchLike, request, retryAfterMs, sleep } from "./http.js";

export const DEVTO_API = "https://dev.to/api";
export const AI_NOTE =
  "*This post was written with AI assistance and reviewed by the author before publishing.*";

export interface DevtoArticleInput {
  title: string;
  body_markdown: string;
  published: boolean;
  tags: string;
  description?: string;
  main_image?: string;
  canonical_url?: string;
  series?: string;
}

const articleResponse = z.object({
  id: z.number(),
  url: z.string(),
  slug: z.string().optional(),
  published: z.boolean().optional(),
  published_at: z.string().nullable().optional(),
});
export type DevtoArticle = z.infer<typeof articleResponse>;

/** Add the AI disclosure once, at the end of the body. */
export function withAiNote(body: string): string {
  if (body.includes(AI_NOTE)) return body;
  return `${body.trimEnd()}\n\n---\n\n${AI_NOTE}\n`;
}

/** Map a post to dev.to's article fields (tags are a comma-separated string). */
export function toArticle(post: Post, published: boolean): DevtoArticleInput {
  const { meta } = post;
  const article: DevtoArticleInput = {
    title: meta.title,
    body_markdown: meta.ai_assisted ? withAiNote(post.body) : post.body,
    published,
    tags: meta.tags.join(","),
  };
  if (meta.description) article.description = meta.description;
  if (meta.cover_image) article.main_image = meta.cover_image;
  if (meta.canonical_url) article.canonical_url = meta.canonical_url;
  if (meta.series) article.series = meta.series;
  return article;
}

export interface DevtoClientOptions {
  apiKey: string;
  fetchImpl?: FetchLike;
  /** Injected in tests so they don't wait. */
  wait?: (ms: number) => Promise<void>;
  baseUrl?: string;
}

/** Pull a readable reason out of a dev.to error body, without echoing secrets. */
async function reason(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text) as { error?: unknown; errors?: unknown };
      const value = json.error ?? json.errors;
      if (value) return typeof value === "string" ? value : JSON.stringify(value);
    } catch {
      /* not JSON */
    }
    return text.slice(0, 200).trim();
  } catch {
    return "";
  }
}

export class DevtoClient {
  private readonly apiKey: string;
  private readonly fetchImpl?: FetchLike;
  private readonly wait: (ms: number) => Promise<void>;
  private readonly baseUrl: string;

  constructor({ apiKey, fetchImpl, wait = sleep, baseUrl = DEVTO_API }: DevtoClientOptions) {
    if (!apiKey) {
      throw new CliError("DEVTO_API_KEY is not set", "Add DEVTO_API_KEY=... to .env (see .env.example).");
    }
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
    this.wait = wait;
    this.baseUrl = baseUrl;
  }

  createArticle(article: DevtoArticleInput): Promise<DevtoArticle> {
    return this.send("POST", "/articles", article);
  }

  updateArticle(id: number, article: DevtoArticleInput): Promise<DevtoArticle> {
    return this.send("PUT", `/articles/${id}`, article);
  }

  private async send(method: "POST" | "PUT", path: string, article: DevtoArticleInput): Promise<DevtoArticle> {
    const init: RequestInit = {
      method,
      headers: {
        "api-key": this.apiKey,
        accept: "application/vnd.forem.api-v1+json",
        "content-type": "application/json",
        "user-agent": "crosspost-cli",
      },
      body: JSON.stringify({ article }),
    };
    const call = () => request(`${this.baseUrl}${path}`, init, { fetchImpl: this.fetchImpl, service: "dev.to" });

    let res = await call();
    if (res.status === 429) {
      await this.wait(retryAfterMs(res.headers.get("retry-after"), 30_000));
      res = await call();
      if (res.status === 429) {
        throw new CliError(
          "dev.to is rate limiting requests (429), even after waiting once",
          "Wait a few minutes before sending again. dev.to limits how fast articles can be created.",
        );
      }
    }

    if (!res.ok) throw await this.httpError(res, method, path);
    const parsed = articleResponse.safeParse(await res.json().catch(() => null));
    if (!parsed.success) {
      throw new CliError("dev.to answered, but not with an article", "Check the post on dev.to, then run crosspost log.");
    }
    return parsed.data;
  }

  private async httpError(res: Response, method: string, path: string): Promise<CliError> {
    const why = await reason(res);
    const detail = why ? `: ${why}` : "";
    switch (res.status) {
      case 401:
        return new CliError("dev.to rejected the API key (401)", "Create a new key in dev.to Settings → Extensions and update DEVTO_API_KEY.");
      case 403:
        return new CliError(`dev.to refused the request (403)${detail}`, "Make sure the key belongs to the article's author.");
      case 404:
        return new CliError(
          `dev.to article not found (404) on ${method} ${path}`,
          "It may have been deleted. Remove its line from .crosspost/log.json to create it again.",
        );
      case 422:
        return new CliError(`dev.to could not accept the article (422)${detail}`, "Fix the field mentioned above in the front matter.");
      default:
        return new CliError(`dev.to returned ${res.status}${detail}`, "Try again in a few minutes.");
    }
  }
}
