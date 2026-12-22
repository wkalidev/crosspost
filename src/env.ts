import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/** Parse .env text, tolerating Windows Notepad: BOM, CRLF and stray spaces or tabs. */
export function parseEnvText(text: string): Record<string, string> {
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(parseEnv(normalized))) {
    const k = key.trim();
    if (k) out[k] = (value ?? "").replace(/\r/g, "").trim();
  }
  return out;
}

/** Load ./.env into process.env without overriding real environment variables. */
export function loadEnv(file = ".env"): void {
  if (!existsSync(file)) return;
  let values: Record<string, string>;
  try {
    values = parseEnvText(readFileSync(file, "utf8"));
  } catch {
    // A broken .env should not crash the CLI; missing keys are reported where needed.
    return;
  }
  for (const [key, value] of Object.entries(values)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function env(name: "DEVTO_API_KEY" | "GROQ_API_KEY" | "GROQ_MODEL"): string | undefined {
  const value = process.env[name]?.replace(/\r/g, "").trim();
  return value ? value : undefined;
}
