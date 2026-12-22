import { rewriteWithAi } from "../ai.js";
import { env } from "../env.js";
import { CliError } from "../errors.js";
import { readPost } from "../frontmatter.js";
import { PostLog } from "../log.js";
import { counts, writeVariants } from "../output.js";
import { dim, ok, spinner, summaryBox, warn } from "../ui.js";
import { buildVariants } from "../variants.js";
import { TWEET_LIMIT } from "../x.js";

export interface VariantsOptions {
  url?: string;
  ai?: boolean;
  out?: string;
}

/** --url wins, then a published dev.to url from the log, then canonical_url. */
async function resolveUrl(slug: string, explicit: string | undefined, canonical: string | undefined, log: PostLog) {
  if (explicit) {
    if (!URL.canParse(explicit) || !/^https?:/.test(explicit)) {
      throw new CliError(`--url "${explicit}" is not a valid URL`, "Pass the full address, e.g. --url https://dev.to/wkalidev/my-post");
    }
    return explicit;
  }
  const published = (await log.all()).filter((e) => e.platform === "devto" && e.slug === slug && e.published).at(-1);
  return published?.url ?? canonical;
}

export async function variantsCommand(file: string, options: VariantsOptions): Promise<void> {
  const post = await readPost(file);
  const log = new PostLog();
  const url = await resolveUrl(post.slug, options.url, post.meta.canonical_url, log);
  const ctx = { post, url };

  let variants = buildVariants(ctx);
  let source = "rules";
  const notes: string[] = [];
  if (!url) notes.push(warn("No URL yet: pass --url <published-url> so every variant links to the post."));

  if (options.ai) {
    const apiKey = env("GROQ_API_KEY");
    if (!apiKey) {
      throw new CliError("--ai needs GROQ_API_KEY", "Get a free key at https://console.groq.com/keys and add GROQ_API_KEY=... to .env");
    }
    const spin = spinner("Rewriting with Groq, then checking every number and link…").start();
    const outcome = await rewriteWithAi(ctx, variants, { apiKey, model: env("GROQ_MODEL") });
    spin.stop();
    variants = outcome.variants;
    const used = Object.entries(outcome.used).filter(([, v]) => v).map(([k]) => k);
    source = used.length ? `ai (${used.join(", ")}), rules for the rest` : "rules (AI output failed validation)";
    notes.push(...outcome.fallbacks.map((f) => warn(f)));
  }

  const { dir, files } = await writeVariants(post.slug, variants, { outDir: options.out, source });
  for (const platform of ["linkedin", "x", "ailounge"] as const) {
    const where = files[platform].replace(/\\/g, "/");
    await log.add({ file: post.file.replace(/\\/g, "/"), slug: post.slug, platform, action: "generated", url: where });
  }

  const c = counts(variants);
  console.log(
    summaryBox(`variants → ${dir.replace(/\\/g, "/")}/`, [
      ok(`${c.tweets} tweets, all ≤ ${TWEET_LIMIT} ${dim(`(longest ${c.longestTweet})`)}`),
      ok(`LinkedIn post ${c.linkedinPost.toLocaleString("en-US")} chars`),
      ok(`LinkedIn article ${c.linkedinArticle.toLocaleString("en-US")} chars, tables turned into lists`),
      ok(`AI Lounge ship, description ${c.shipDescription}/500`),
      dim(`  written by: ${source}`),
      ...notes,
      dim(`  Copy one: crosspost copy ${post.slug} x`),
    ]),
  );
}
