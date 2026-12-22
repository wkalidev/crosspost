import { PostLog } from "../log.js";
import { bold, dim } from "../ui.js";

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-22T17:27:00.000Z" → "2026-12-22 18:27" in the machine's time zone. The log itself stays UTC. */
export function formatLocalDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function logCommand({ slug }: { slug?: string } = {}): Promise<void> {
  const entries = (await new PostLog().all()).filter((e) => !slug || e.slug === slug);
  if (!entries.length) {
    console.log(dim("Nothing sent yet. Try: crosspost devto posts/<slug>.md"));
    return;
  }
  const rows = entries.map((e) => [
    formatLocalDate(e.date),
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
