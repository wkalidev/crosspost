import { existsSync } from "node:fs";

/** Load ./.env into process.env without overriding real environment variables. */
export function loadEnv(file = ".env"): void {
  if (!existsSync(file)) return;
  try {
    process.loadEnvFile(file);
  } catch {
    // A broken .env should not crash the CLI; missing keys are reported where needed.
  }
}

export function env(name: "DEVTO_API_KEY" | "GROQ_API_KEY" | "GROQ_MODEL"): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}
