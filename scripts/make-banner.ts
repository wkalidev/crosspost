/**
 * Builds docs/banner.png (1280×640), also used as the GitHub social preview.
 *
 *   npm run banner
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { LIME, markSvg, MUTED, NAVY, NAVY_2, NAVY_LINE, ROOT, textPath, WHITE } from "./brand.js";

const W = 1280;
const H = 640;

/** The Markdown file on the left. */
async function fileCard(x: number, y: number): Promise<string> {
  const w = 330;
  const h = 330;
  const lines: [string, string, "mono-500" | "mono-700"][] = [
    ["---", MUTED, "mono-500"],
    ['title: "19 of 20 pools', WHITE, "mono-500"],
    ['        were fake"', WHITE, "mono-500"],
    ["tags: [solana, ai]", WHITE, "mono-500"],
    ["---", MUTED, "mono-500"],
    ["## Lesson 1", LIME, "mono-700"],
    ["Write it once.", MUTED, "mono-500"],
  ];
  const parts = [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${NAVY_2}" stroke="${NAVY_LINE}" stroke-width="2"/>`,
    `<path d="M${x} ${y + 22}a22 22 0 0 1 22-22h${w - 44}a22 22 0 0 1 22 22v32H${x}z" fill="#1C2446"/>`,
    ...["#FF6B6B", "#FFD166", LIME].map((c, i) => `<circle cx="${x + 28 + i * 22}" cy="${y + 27}" r="6" fill="${c}"/>`),
    (await textPath("mono-500", "post.md", x + w - 22, y + 33, 17, MUTED, "end")).svg,
  ];
  for (const [i, [text, color, key]] of lines.entries()) {
    parts.push((await textPath(key, text, x + 28, y + 100 + i * 34, 20, color)).svg);
  }
  return parts.join("\n");
}

/** A small platform card on the right. */
async function platformCard(x: number, y: number, chip: string, name: string, detail: string): Promise<string> {
  const w = 330;
  const h = 76;
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${NAVY_2}" stroke="${NAVY_LINE}" stroke-width="2"/>`,
    `<rect x="${x + 16}" y="${y + 16}" width="44" height="44" rx="12" fill="${LIME}"/>`,
    (await textPath("mono-700", chip, x + 38, y + 45, chip.length > 2 ? 15 : 19, NAVY, "middle")).svg,
    (await textPath("inter-600", name, x + 78, y + 36, 22, WHITE)).svg,
    (await textPath("inter-400", detail, x + 78, y + 60, 16, MUTED)).svg,
  ].join("\n");
}

async function banner(): Promise<string> {
  const fileX = 120;
  const fileY = 238;
  const cardX = 830;
  const cardYs = [214, 302, 390, 478];
  const from = { x: fileX + 330 + 14, y: fileY + 165 };

  const arrows = cardYs
    .map((cy) => {
      const to = { x: cardX - 22, y: cy + 38 };
      const mid = (from.x + to.x) / 2;
      return `<path d="M${from.x} ${from.y}C${mid} ${from.y} ${mid} ${to.y} ${to.x} ${to.y}" marker-end="url(#head)"/>`;
    })
    .join("\n");

  const title = await textPath("mono-700", "crosspost", W / 2, 122, 84, WHITE, "middle");
  const tagline = await textPath("inter-600", "Write once. Show up everywhere.", W / 2, 174, 30, LIME, "middle");
  const sign = await textPath("mono-500", "{wk}", 112, 74, 26, LIME);
  const handle = await textPath("inter-400", "wkalidev", W - 64, 74, 20, MUTED, "end");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.62" r="0.55">
      <stop offset="0" stop-color="${LIME}" stop-opacity="0.10"/>
      <stop offset="1" stop-color="${LIME}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="dots" width="32" height="32" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="${WHITE}" fill-opacity="0.06"/>
    </pattern>
    <marker id="head" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="5" markerHeight="5" orient="auto">
      <path d="M1 1L11 6L1 11z" fill="${LIME}"/>
    </marker>
  </defs>
  <rect width="${W}" height="${H}" fill="${NAVY}"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <g transform="translate(64 44) scale(0.0703125)">${markSvg()}</g>
  ${sign.svg}
  ${handle.svg}
  ${title.svg}
  ${tagline.svg}
  ${await fileCard(fileX, fileY)}
  <g fill="none" stroke="${LIME}" stroke-width="4" stroke-linecap="round">${arrows}</g>
  <circle cx="${from.x}" cy="${from.y}" r="9" fill="${LIME}"/>
  ${await platformCard(cardX, cardYs[0]!, "DEV", "dev.to", "draft via the official API")}
  ${await platformCard(cardX, cardYs[1]!, "in", "LinkedIn", "article and short post")}
  ${await platformCard(cardX, cardYs[2]!, "X", "X", "thread, every post ≤ 280")}
  ${await platformCard(cardX, cardYs[3]!, "AI", "AI Lounge", "Ship post, ready to paste")}
</svg>`;
}

const svg = await banner();
const png = new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng();
await writeFile(path.join(ROOT, "docs", "banner.png"), png);
console.log("wrote docs/banner.png");
