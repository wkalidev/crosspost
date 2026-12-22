import { DevtoClient, type DevtoArticle, toArticle } from "./devto.js";
import type { Post } from "./frontmatter.js";
import type { PostLog } from "./log.js";

export interface PublishResult {
  article: DevtoArticle;
  action: "created" | "updated";
  published: boolean;
}

/** Send a post to dev.to: update it if the log knows it, create it otherwise. */
export async function publishToDevto(
  post: Post,
  { client, log, publish = false }: { client: DevtoClient; log: PostLog; publish?: boolean },
): Promise<PublishResult> {
  const article = toArticle(post, publish);
  const previous = await log.findDevto(post.slug);
  const id = previous?.id === undefined ? undefined : Number(previous.id);
  const result =
    id !== undefined && Number.isInteger(id)
      ? { article: await client.updateArticle(id, article), action: "updated" as const }
      : { article: await client.createArticle(article), action: "created" as const };
  await log.add({
    file: post.file.replace(/\\/g, "/"),
    slug: post.slug,
    platform: "devto",
    action: result.action,
    id: result.article.id,
    url: result.article.url,
    published: publish,
  });
  return { ...result, published: publish };
}
