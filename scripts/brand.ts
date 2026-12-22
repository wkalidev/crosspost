import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import opentype, { type Font } from "opentype.js";

/** wkalidev brand */
export const NAVY = "#0C1022";
export const NAVY_2 = "#151B36";
export const NAVY_LINE = "#2A3360";
export const LIME = "#D6F048";
export const WHITE = "#FFFFFF";
export const MUTED = "#8A93B8";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, "scripts", ".fonts");

// Static TTFs (SIL Open Font License) from Google Fonts; cached, never committed.
const FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700&display=swap";

export type FontKey = "inter-400" | "inter-600" | "inter-800" | "mono-500" | "mono-700";

export async function fontFiles(): Promise<Record<FontKey, string>> {
  const keys: FontKey[] = ["inter-400", "inter-600", "inter-800", "mono-500", "mono-700"];
  const files = Object.fromEntries(keys.map((k) => [k, path.join(CACHE, `${k}.ttf`)])) as Record<FontKey, string>;
  if (keys.every((k) => existsSync(files[k]))) return files;

  await mkdir(CACHE, { recursive: true });
  // Without a browser user agent the CSS API answers with TTF links.
  const css = await (await fetch(FONT_CSS, { signal: AbortSignal.timeout(15_000) })).text();
  const blocks = css.split("@font-face").slice(1);
  for (const block of blocks) {
    const family = /font-family:\s*'([^']+)'/.exec(block)?.[1];
    const weight = /font-weight:\s*(\d+)/.exec(block)?.[1];
    const url = /url\((https:[^)]+\.ttf)\)/.exec(block)?.[1];
    if (!family || !weight || !url) continue;
    const key = `${family === "Inter" ? "inter" : "mono"}-${weight}` as FontKey;
    if (!keys.includes(key)) continue;
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`font download failed: ${family} ${weight} (${res.status})`);
    await writeFile(files[key], Buffer.from(await res.arrayBuffer()));
  }
  for (const k of keys) if (!existsSync(files[k])) throw new Error(`missing font ${k}`);
  return files;
}

const loaded = new Map<string, Font>();

export async function font(key: FontKey): Promise<Font> {
  const files = await fontFiles();
  if (!loaded.has(key)) {
    const buf = await readFile(files[key]);
    loaded.set(key, opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)));
  }
  return loaded.get(key)!;
}

/** Text as an outlined <path>, so the SVG looks the same without the font installed. */
export async function textPath(
  key: FontKey,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  anchor: "start" | "middle" | "end" = "start",
  extra = "",
): Promise<{ svg: string; width: number }> {
  const f = await font(key);
  const width = f.getAdvanceWidth(text, size);
  const left = anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
  const d = f.getPath(text, left, y, size).toPathData(2);
  return { svg: `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`, width };
}

/**
 * The crosspost mark in a 512×512 box: one page on the left, three lime
 * strokes fanning out to three nodes on the right.
 */
export function markSvg(): string {
  return `
  <rect width="512" height="512" rx="116" fill="${NAVY}"/>
  <path d="M92 132h104l48 48v200a20 20 0 0 1-20 20H92a20 20 0 0 1-20-20V152a20 20 0 0 1 20-20z" fill="${WHITE}"/>
  <path d="M196 132v48h48z" fill="#C9CFE6"/>
  <rect x="100" y="216" width="92" height="20" rx="10" fill="${NAVY}"/>
  <rect x="100" y="260" width="116" height="20" rx="10" fill="${NAVY}"/>
  <rect x="100" y="304" width="72" height="20" rx="10" fill="${NAVY}"/>
  <g fill="none" stroke="${LIME}" stroke-width="30" stroke-linecap="round">
    <path d="M268 266C330 266 340 150 398 150"/>
    <path d="M268 266H398"/>
    <path d="M268 266C330 266 340 382 398 382"/>
  </g>
  <g fill="${LIME}">
    <circle cx="420" cy="150" r="34"/>
    <circle cx="420" cy="266" r="34"/>
    <circle cx="420" cy="382" r="34"/>
  </g>`;
}

export async function writeText(rel: string, content: string): Promise<void> {
  const file = path.join(ROOT, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content.trim() + "\n", "utf8");
  console.log(`wrote ${rel}`);
}
