import { DevtoClient } from "../devto.js";
import { env } from "../env.js";
import { readPost } from "../frontmatter.js";
import { PostLog } from "../log.js";
import { publishToDevto } from "../publish.js";
import { dim, link, ok, spinner, summaryBox } from "../ui.js";

export async function devtoCommand(file: string, { publish = false }: { publish?: boolean }): Promise<void> {
  const post = await readPost(file);
  const client = new DevtoClient({ apiKey: env("DEVTO_API_KEY") ?? "" });
  const log = new PostLog();
  const spin = spinner(`Sending "${post.meta.title}" to dev.to…`).start();
  try {
    const { article, action } = await publishToDevto(post, { client, log, publish });
    spin.stop();
    const kind = publish ? "post" : "draft";
    const lines = [
      ok(`dev.to ${kind} ${action} ${dim(`(id ${article.id})`)}`),
      `  ${link(article.url)}`,
    ];
    if (!publish) lines.push(dim("  Drafts are private. Publish from dev.to, or run again with --publish."));
    if (post.meta.ai_assisted) lines.push(dim("  AI-assisted note added at the end."));
    console.log(summaryBox("dev.to", lines));
  } catch (err) {
    spin.stop();
    throw err;
  }
}
