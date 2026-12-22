import boxen from "boxen";
import ora, { type Ora } from "ora";
import pc from "picocolors";
import { CliError } from "./errors.js";

export const ok = (text: string) => `${pc.green("✔")} ${text}`;
export const warn = (text: string) => `${pc.yellow("!")} ${text}`;
export const dim = pc.dim;
export const bold = pc.bold;
export const link = (url: string) => pc.cyan(pc.underline(url));

export const HEADER = [
  pc.dim("┌────┐"),
  `${pc.dim("│")}${pc.bold(pc.green("{wk}"))}${pc.dim("│")} ${pc.bold("crosspost")}`,
  `${pc.dim("└────┘")} ${pc.dim("write once. show up everywhere.")}`,
  "",
].join("\n");

export function spinner(text: string): Ora {
  return ora({ text, color: "green", isEnabled: process.stdout.isTTY && !process.env.CI });
}

/** The neat box at the end of a command. */
export function summaryBox(title: string, lines: string[]): string {
  return boxen(lines.join("\n"), {
    title: pc.bold(title),
    titleAlignment: "left",
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    margin: { top: 1, bottom: 0, left: 0, right: 0 },
    borderStyle: "round",
    borderColor: "green",
  });
}

/** ✖ message, then a one-line fix. Never prints environment values. */
export function formatError(err: unknown): string {
  if (err instanceof CliError) {
    return `${pc.red("✖")} ${err.message}${err.hint ? `\n  ${pc.dim("→")} ${err.hint}` : ""}`;
  }
  const message = err instanceof Error ? err.message : String(err);
  return `${pc.red("✖")} ${message}\n  ${pc.dim("→")} This looks like a bug. Please open an issue: https://github.com/wkalidev/crosspost/issues`;
}
