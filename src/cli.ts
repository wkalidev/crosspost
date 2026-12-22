import { Argument, Command, Option } from "commander";
import pkg from "../package.json" with { type: "json" };
import { checkCommand } from "./commands/check.js";
import { copyCommand } from "./commands/copy.js";
import { devtoCommand } from "./commands/devto.js";
import { logCommand } from "./commands/log.js";
import { newCommand } from "./commands/new.js";
import { variantsCommand } from "./commands/variants.js";
import { loadEnv } from "./env.js";
import { COPY_TARGETS } from "./output.js";
import { formatError, HEADER } from "./ui.js";

loadEnv();

const program = new Command()
  .name("crosspost")
  .description("Write once in Markdown. Publish to dev.to, get ready-to-paste LinkedIn, X and AI Lounge versions.")
  .version(pkg.version, "-v, --version")
  .addHelpText("beforeAll", HEADER)
  .showHelpAfterError("(run crosspost --help for usage)");

program
  .command("new")
  .description("create posts/<slug>.md from a template")
  .argument("<slug>", "lowercase-words-with-dashes")
  .action(async (slug: string) => {
    await newCommand(slug);
  });

program
  .command("check")
  .description("validate a post and show word count, reading time and tags")
  .argument("<file>", "posts/<slug>.md")
  .action((file: string) => checkCommand(file));

program
  .command("devto")
  .description("send a post to dev.to (a draft unless --publish); updates it if already sent")
  .argument("<file>", "posts/<slug>.md")
  .option("--publish", "make it public right away", false)
  .action((file: string, opts: { publish: boolean }) => devtoCommand(file, opts));

program
  .command("variants")
  .description("write LinkedIn, X and AI Lounge versions to out/<slug>/")
  .argument("<file>", "posts/<slug>.md")
  .option("--url <published-url>", "link to put in every variant (default: dev.to URL from the log, then canonical_url)")
  .option("--ai", "rewrite with Groq (needs GROQ_API_KEY), then validate; falls back to rules", false)
  .option("--out <dir>", "output folder", "out")
  .action((file: string, opts: { url?: string; ai: boolean; out: string }) => variantsCommand(file, opts));

program
  .command("copy")
  .description("copy a variant to the clipboard")
  .argument("<slug>", "the post slug")
  .addArgument(new Argument("<target>", "what to copy").choices(Object.keys(COPY_TARGETS)))
  .addOption(new Option("--part <n>", "copy only tweet n of the X thread"))
  .action((slug: string, target: string, opts: { part?: string }) => copyCommand(slug, target, opts));

program
  .command("log")
  .description("show what went where: file, platform, id, url, date")
  .option("--slug <slug>", "only this post")
  .action((opts: { slug?: string }) => logCommand(opts));

try {
  await program.parseAsync();
} catch (err) {
  console.error(formatError(err));
  process.exitCode = 1;
}
