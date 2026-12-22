import { z } from "zod";
import { CliError } from "./errors.js";
import { type FetchLike, request } from "./http.js";
import { plainText } from "./markdown.js";
import { BANNED_PHRASES, checkGenerated } from "./validators.js";
import {
  assertLinkedinPost,
  hashtags,
  sourceFacts,
  type VariantContext,
  type Variants,
} from "./variants.js";
import { assertThread, numberThread, THREAD_MAX, THREAD_MIN } from "./x.js";

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

const aiAnswer = z.object({
  thread: z.array(z.string().min(1)).min(THREAD_MIN - 1).max(THREAD_MAX - 1),
  linkedin_post: z.string().min(1),
});

export interface AiOutcome {
  variants: Variants;
  /** Which pieces the model wrote; the rest are the rule-based drafts. */
  used: { x: boolean; linkedin: boolean };
  /** Why a piece fell back to the rule-based draft. */
  fallbacks: string[];
}

function prompt(ctx: VariantContext, draft: Variants): { system: string; user: string } {
  const system = [
    "You rewrite a developer's blog post into social posts. Write like a person talking to other developers:",
    "casual, plain, specific, short sentences. First person singular.",
    "Hard rules:",
    "- Use only facts and numbers that are in the source, written exactly as in the source. Never round, never add a number.",
    "- No links, no hashtags, no @mentions: they are added afterwards.",
    "- Never mention a real first name, a city or a country. The author's handle is wkalidev.",
    `- Never use these phrases: ${BANNED_PHRASES.join("; ")}. No "+" between words. No emoji except one 🧵 at the end of the first post.`,
    "- No thread numbers like 1/ or 2/: they are added afterwards.",
    `Return JSON only: {"thread": [${THREAD_MIN - 1} to ${THREAD_MAX - 1} strings, each under 250 characters, the first one a hook], "linkedin_post": "500 to 1000 characters, short paragraphs"}.`,
  ].join("\n");
  const user = [
    `TITLE: ${ctx.post.meta.title}`,
    ctx.post.meta.description ? `DESCRIPTION: ${ctx.post.meta.description}` : "",
    "SOURCE POST:",
    plainText(ctx.post.body).slice(0, 12_000),
    "",
    "RULE-BASED DRAFT OF THE THREAD (improve the tone, keep the facts):",
    draft.xThread.slice(0, -1).join("\n---\n"),
  ]
    .filter(Boolean)
    .join("\n");
  return { system, user };
}

async function askGroq(
  ctx: VariantContext,
  draft: Variants,
  { apiKey, model, fetchImpl }: { apiKey: string; model: string; fetchImpl?: FetchLike },
): Promise<z.infer<typeof aiAnswer>> {
  const { system, user } = prompt(ctx, draft);
  const res = await request(
    GROQ_URL,
    {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    },
    { fetchImpl, service: "Groq" },
  );
  if (res.status === 401) throw new CliError("Groq rejected GROQ_API_KEY (401)");
  if (res.status === 429) throw new CliError("Groq free tier rate limit reached (429)");
  if (res.status === 404 || res.status === 400) throw new CliError(`Groq refused the request (${res.status}); the model "${model}" may be retired, set GROQ_MODEL`);
  if (!res.ok) throw new CliError(`Groq returned ${res.status}`);
  const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const content = body?.choices?.[0]?.message?.content;
  if (!content) throw new CliError("Groq returned an empty answer");
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    throw new CliError("Groq did not return valid JSON");
  }
  const parsed = aiAnswer.safeParse(json);
  if (!parsed.success) throw new CliError("Groq's answer did not have the expected shape");
  return parsed.data;
}

/**
 * Rewrite the X thread and the LinkedIn post with Groq, then validate them
 * exactly like the rule-based ones. Anything that fails falls back.
 */
export async function rewriteWithAi(
  ctx: VariantContext,
  draft: Variants,
  { apiKey, model = DEFAULT_GROQ_MODEL, fetchImpl }: { apiKey: string; model?: string; fetchImpl?: FetchLike },
): Promise<AiOutcome> {
  const outcome: AiOutcome = { variants: { ...draft }, used: { x: false, linkedin: false }, fallbacks: [] };
  let answer: z.infer<typeof aiAnswer>;
  try {
    answer = await askGroq(ctx, draft, { apiKey, model, fetchImpl });
  } catch (err) {
    outcome.fallbacks.push(`AI rewrite skipped: ${(err as Error).message}`);
    return outcome;
  }
  const facts = sourceFacts(ctx);

  // X: the model writes the hook and the middle, we add numbers and the link post.
  const closing = draft.xThread.at(-1)!.replace(/^\d+\/\s/, "");
  const thread = numberThread([...answer.thread.map((t) => t.trim()), closing]);
  try {
    assertThread(thread);
    const problems = checkGenerated(answer.thread.join("\n\n"), facts);
    if (problems.length) throw new Error(problems.join("; "));
    outcome.variants.xThread = thread;
    outcome.used.x = true;
  } catch (err) {
    outcome.fallbacks.push(`X thread kept rule-based: ${(err as Error).message.split("\n").join(" ")}`);
  }

  // LinkedIn: the model writes the text, we add the link and the hashtags.
  const link = ctx.url ?? Object.values(ctx.post.meta.links)[0];
  const tags = hashtags(ctx.post).join(" ");
  const linkedin = [answer.linkedin_post.trim(), link ? `Full write-up: ${link}` : "", tags].filter(Boolean).join("\n\n");
  try {
    assertLinkedinPost(linkedin);
    const problems = checkGenerated(answer.linkedin_post, facts);
    if (problems.length) throw new Error(problems.join("; "));
    outcome.variants.linkedinPost = linkedin;
    outcome.used.linkedin = true;
  } catch (err) {
    outcome.fallbacks.push(`LinkedIn post kept rule-based: ${(err as Error).message}`);
  }
  return outcome;
}
