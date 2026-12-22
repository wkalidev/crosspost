import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CliError } from "../errors.js";
import { postTemplate } from "../template.js";
import { dim, ok } from "../ui.js";

export async function newCommand(slug: string, { dir = "posts" }: { dir?: string } = {}): Promise<string> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new CliError(`"${slug}" is not a valid slug`, "Use lowercase words joined by dashes, e.g. crosspost new my-first-post");
  }
  const file = path.join(dir, `${slug}.md`);
  if (existsSync(file)) {
    throw new CliError(`${file} already exists`, "Pick another slug, or edit the file directly.");
  }
  await mkdir(dir, { recursive: true });
  await writeFile(file, postTemplate(slug), "utf8");
  console.log(ok(`Created ${file}`));
  console.log(dim(`  Next: write it, then run crosspost check ${file.replace(/\\/g, "/")}`));
  return file;
}
