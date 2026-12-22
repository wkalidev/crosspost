import { PostLog } from "../log.js";
import { bold, dim } from "../ui.js";

export async function logCommand({ slug }: { slug?: string } = {}): Promise<void> {
  const entries = (await new PostLog().all()).filter((e) => !slug || e.slug === slug);
  if (!entries.length) {
    console.log(dim("Nothing sent yet. Try: crosspost devto posts/<slug>.md"));
    return;
  }
  const rows = entries.map((e) => [
    e.date.slice(0, 16).replace("T", " "),
    e.file.replace(/\\/g, "/"),
    e.platform,
    `${e.action}${e.platform === "devto" ? (e.published ? " (public)" : " (draft)") : ""}`,
    e.id === undefined ? "" : String(e.id),
    e.url ?? "",
  ]);
  const head = ["date", "file", "platform", "action", "id", "url"];
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (r: string[]) => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(widths[i]!))).join("  ");
  console.log(bold(line(head)));
  for (const r of rows) console.log(line(r));
}
