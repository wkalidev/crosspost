import { CliError } from "../errors.js";
import { COPY_TARGETS, type CopyTarget, readVariant } from "../output.js";
import { ok } from "../ui.js";
import { parseThread, tweetLength } from "../x.js";

export async function copyCommand(slug: string, target: string, { part }: { part?: string } = {}): Promise<void> {
  if (!(target in COPY_TARGETS)) {
    throw new CliError(`Unknown target "${target}"`, `Use one of: ${Object.keys(COPY_TARGETS).join(", ")}`);
  }
  let text = await readVariant(slug, target as CopyTarget);
  let what = target === "x" ? "X thread" : target === "ailounge" ? "AI Lounge ship JSON" : `${target} text`;
  if (part !== undefined) {
    if (target !== "x") throw new CliError("--part only works with x", "Example: crosspost copy my-post x --part 2");
    const posts = parseThread(text);
    const index = Number(part);
    if (!Number.isInteger(index) || index < 1 || index > posts.length) {
      throw new CliError(`--part must be between 1 and ${posts.length}`);
    }
    text = posts[index - 1]!;
    what = `tweet ${index}/${posts.length} (${tweetLength(text)} chars)`;
  }
  const { default: clipboard } = await import("clipboardy");
  try {
    await clipboard.write(text.trimEnd());
  } catch {
    throw new CliError("Could not reach the clipboard", "On Linux, install xsel or wl-clipboard. Or open the file in out/ and copy it by hand.");
  }
  console.log(ok(`Copied the ${what} for ${slug} to the clipboard`));
}
