import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { env, loadEnv, parseEnvText } from "../src/env.js";

const KEYS = ["DEVTO_API_KEY", "GROQ_API_KEY", "GROQ_MODEL"] as const;
let dir: string;
let saved: Record<string, string | undefined>;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "crosspost-env-"));
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
});
afterEach(async () => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  await rm(dir, { recursive: true, force: true });
});

// What Windows Notepad can produce: a BOM, CRLF line ends, and a pasted key with spaces or tabs around it.
const notepad = "\uFEFFDEVTO_API_KEY= abc123 \t\r\nGROQ_API_KEY=\"gsk_xyz\"\r\n  GROQ_MODEL =llama \r\n";

describe("parseEnvText", () => {
  it("strips the BOM, \\r and surrounding whitespace from every key and value", () => {
    expect(parseEnvText(notepad)).toEqual({ DEVTO_API_KEY: "abc123", GROQ_API_KEY: "gsk_xyz", GROQ_MODEL: "llama" });
  });

  it("handles old Mac line ends and empty values", () => {
    expect(parseEnvText("A=1\rB=\r")).toEqual({ A: "1", B: "" });
  });
});

describe("loadEnv", () => {
  it("loads a Notepad-saved .env so the keys work", async () => {
    const file = path.join(dir, ".env");
    await writeFile(file, notepad, "utf8");
    loadEnv(file);
    expect(process.env.DEVTO_API_KEY).toBe("abc123");
    expect(env("DEVTO_API_KEY")).toBe("abc123");
    expect(env("GROQ_API_KEY")).toBe("gsk_xyz");
    expect(env("GROQ_MODEL")).toBe("llama");
  });

  it("never overrides a variable already set in the environment", async () => {
    process.env.DEVTO_API_KEY = "from-shell";
    const file = path.join(dir, ".env");
    await writeFile(file, "DEVTO_API_KEY=from-file\r\n", "utf8");
    loadEnv(file);
    expect(env("DEVTO_API_KEY")).toBe("from-shell");
  });

  it("does nothing when the file is missing", () => {
    loadEnv(path.join(dir, "nope.env"));
    expect(env("DEVTO_API_KEY")).toBeUndefined();
  });
});

describe("env", () => {
  it("cleans values set directly in the environment too", () => {
    process.env.GROQ_API_KEY = " gsk_abc\r";
    expect(env("GROQ_API_KEY")).toBe("gsk_abc");
    process.env.GROQ_API_KEY = " \r ";
    expect(env("GROQ_API_KEY")).toBeUndefined();
  });
});
