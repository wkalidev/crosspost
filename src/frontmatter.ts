import { readFile } from "node:fs/promises";
import matter from "gray-matter";
import { z } from "zod";
import { CliError } from "./errors.js";

const url = (field: string) =>
  z.url({ protocol: /^https?$/, error: `${field} must be a full http(s) URL` });

const tag = z
  .string({ error: "each tag must be text" })
  .regex(/^[a-z0-9]+$/, {
    error: (issue) =>
      `tag "${String(issue.input)}" must be lowercase letters and digits only (dev.to rule)`,
  });

export const frontMatterSchema = z.object({
  title: z
    .string({ error: "title is missing" })
    .trim()
    .min(1, { error: "title is missing" })
    .max(250, { error: "title is longer than 250 characters" }),
  description: z.string().trim().max(500, { error: "description is longer than 500 characters" }).optional(),
  tags: z
    .array(tag, { error: "tags must be a list, e.g. tags: [solana, security]" })
    .max(4, { error: "dev.to allows at most 4 tags" })
    .default([]),
  cover_image: url("cover_image").optional(),
  canonical_url: url("canonical_url").optional(),
  series: z.string().trim().min(1).optional(),
  /** Name of the thing you shipped, used as the AI Lounge Ship title. */
  product: z.string().trim().min(1).max(120).optional(),
  links: z.record(z.string(), url("each link")).default({}),
  built_with: z.array(z.string().trim().min(1)).default([]),
  ai_assisted: z.boolean({ error: "ai_assisted must be true or false" }).default(false),
});

export type FrontMatter = z.infer<typeof frontMatterSchema>;

export interface Post {
  /** File name without extension: posts/my-post.md → my-post */
  slug: string;
  file: string;
  meta: FrontMatter;
  body: string;
}

function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.length ? issue.path.join(".") : "front matter";
    // Our messages already name the field; zod's defaults don't.
    return issue.message.includes(String(issue.path[0] ?? "")) && issue.path.length
      ? issue.message
      : `${where}: ${issue.message}`;
  });
}

export class FrontMatterError extends CliError {
  readonly problems: string[];

  constructor(file: string, problems: string[]) {
    super(
      `${file} has ${problems.length} front matter problem${problems.length > 1 ? "s" : ""}:\n` +
        problems.map((p) => `  • ${p}`).join("\n"),
      "Fix the fields above at the top of the file, between the two --- lines.",
    );
    this.name = "FrontMatterError";
    this.problems = problems;
  }
}

export function slugFromFile(file: string): string {
  const base = file.split(/[\\/]/).pop() ?? file;
  return base.replace(/\.mdx?$/i, "");
}

/** Parse and validate a post from its raw text. */
export function parsePost(raw: string, file = "post.md"): Post {
  let parsed: matter.GrayMatterFile<string>;
  try {
    // A fresh options object disables gray-matter's cache between calls.
    parsed = matter(raw, {});
  } catch (err) {
    throw new CliError(
      `${file}: the front matter is not valid YAML (${(err as Error).message.split("\n")[0]})`,
      "Check quotes and indentation between the two --- lines.",
    );
  }
  if (!parsed.matter || Object.keys(parsed.data).length === 0) {
    throw new FrontMatterError(file, ["no front matter found (it must start with --- on line 1)"]);
  }
  const result = frontMatterSchema.safeParse(parsed.data);
  if (!result.success) throw new FrontMatterError(file, formatIssues(result.error));
  const body = parsed.content.replace(/^\s*\n/, "").trimEnd() + "\n";
  if (body.trim().length === 0) throw new FrontMatterError(file, ["the post body is empty"]);
  return { slug: slugFromFile(file), file, meta: result.data, body };
}

export async function readPost(file: string): Promise<Post> {
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    throw new CliError(`Can't read ${file}`, "Check the path, e.g. crosspost check posts/my-post.md");
  }
  return parsePost(raw, file);
}
