/**
 * Builds assets/icon.svg, icon.png (512×512) and the horizontal logos for
 * light and dark GitHub themes. Text is outlined, so no font is needed to view them.
 *
 *   npm run logo
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { LIME, markSvg, NAVY, ROOT, textPath, WHITE, writeText } from "./brand.js";

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="crosspost">${markSvg()}</svg>`;

async function horizontal(textColor: string, signColor: string): Promise<string> {
  const word = await textPath("mono-700", "crosspost", 232, 136, 104, textColor);
  const sign = await textPath("mono-500", "{wk}", 232 + word.width + 14, 72, 30, signColor);
  const width = Math.ceil(232 + word.width + 14 + sign.width + 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="200" viewBox="0 0 ${width} 200" role="img" aria-label="crosspost">
  <g transform="translate(8 8) scale(0.359375)">${markSvg()}</g>
  ${word.svg}
  ${sign.svg}
</svg>`;
}

await writeText("assets/icon.svg", icon);
const light = await horizontal(NAVY, "#7A8A1A");
const dark = await horizontal(WHITE, LIME);
await writeText("assets/logo-light.svg", light);
await writeText("assets/logo-dark.svg", dark);
await writeText("assets/logo.svg", light);

const png = new Resvg(icon, { fitTo: { mode: "width", value: 512 } }).render().asPng();
await writeFile(path.join(ROOT, "assets/icon.png"), png);
console.log("wrote assets/icon.png");
