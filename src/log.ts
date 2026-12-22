import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const platformSchema = z.enum(["devto", "linkedin", "x", "ailounge"]);
export type Platform = z.infer<typeof platformSchema>;

export const logEntrySchema = z.object({
  file: z.string(),
  slug: z.string(),
  platform: platformSchema,
  action: z.enum(["created", "updated", "generated"]),
  id: z.union([z.number(), z.string()]).optional(),
  url: z.string().optional(),
  published: z.boolean().optional(),
  date: z.string(),
});
export type LogEntry = z.infer<typeof logEntrySchema>;

const logFileSchema = z.object({ version: z.literal(1), entries: z.array(logEntrySchema) });

export const DEFAULT_LOG_PATH = path.join(".crosspost", "log.json");

/** A JSON history of what went where, kept next to the posts. */
export class PostLog {
  constructor(readonly file = DEFAULT_LOG_PATH) {}

  async all(): Promise<LogEntry[]> {
    let raw: string;
    try {
      raw = await readFile(this.file, "utf8");
    } catch {
      return [];
    }
    const parsed = logFileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.entries : [];
  }

  async add(entry: Omit<LogEntry, "date"> & { date?: string }): Promise<LogEntry> {
    const full = logEntrySchema.parse({ ...entry, date: entry.date ?? new Date().toISOString() });
    const entries = await this.all();
    entries.push(full);
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify({ version: 1, entries }, null, 2) + "\n", "utf8");
    return full;
  }

  /** The latest dev.to article for a slug, so we update instead of duplicating. */
  async findDevto(slug: string): Promise<LogEntry | undefined> {
    const entries = await this.all();
    return entries.filter((e) => e.platform === "devto" && e.slug === slug && e.id !== undefined).at(-1);
  }
}
