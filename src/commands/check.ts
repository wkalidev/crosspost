import { readPost } from "../frontmatter.js";
import { postStats } from "../stats.js";
import { bold, dim, ok, summaryBox, warn } from "../ui.js";

export async function checkCommand(file: string): Promise<void> {
  const post = await readPost(file);
  const { words, readingMinutes } = postStats(post.body);
  const { meta } = post;
  const lines = [
    ok(`${bold(meta.title)}`),
    `${dim("slug")}          ${post.slug}`,
    `${dim("words")}         ${words.toLocaleString("en-US")}`,
    `${dim("reading time")}  ${readingMinutes} min`,
    `${dim("tags")}          ${meta.tags.length ? meta.tags.map((t) => `#${t}`).join(" ") : "none"}`,
    `${dim("links")}         ${Object.keys(meta.links).join(", ") || "none"}`,
    `${dim("ai_assisted")}   ${meta.ai_assisted ? "yes (a note is added on dev.to)" : "no"}`,
  ];
  if (meta.tags.length === 0) lines.push(warn("No tags: dev.to posts with tags get found more."));
  if (!meta.description) lines.push(warn("No description: dev.to will use the first lines of the post."));
  console.log(summaryBox("check passed", lines));
}
