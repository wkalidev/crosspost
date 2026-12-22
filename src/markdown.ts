/**
 * Small, dependency-free Markdown helpers. They work line by line and never
 * touch the inside of fenced code blocks unless that is their job.
 */

const FENCE = /^\s*(```|~~~)/;

/** Split a table row into trimmed cells, honouring escaped pipes. */
function cells(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"));
}

const isSeparator = (line: string) => line.includes("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line);
const isRow = (line: string) => line.trim().includes("|") && line.trim().length > 1;

/**
 * Turn GitHub-style tables into bullet lists (LinkedIn articles have no tables).
 *
 *   | Endpoint | Used for |      →   - /tokens: Name, symbol
 *   | --- | --- |
 *   | /tokens | Name, symbol |
 *
 * Tables with 3+ columns become "- first — Header: value; Header: value".
 */
export function tablesToBullets(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (FENCE.test(line)) inFence = !inFence;
    const next = lines[i + 1];
    if (!inFence && isRow(line) && next !== undefined && isSeparator(next)) {
      const headers = cells(line);
      i += 2;
      while (i < lines.length && isRow(lines[i]!) && !FENCE.test(lines[i]!)) {
        const row = cells(lines[i]!);
        const [first = "", ...rest] = row;
        if (headers.length <= 2) {
          out.push(rest.length && rest[0] ? `- ${first}: ${rest.join(", ")}` : `- ${first}`);
        } else {
          const parts = rest
            .map((value, j) => (value ? `${headers[j + 1] ?? ""}: ${value}`.replace(/^: /, "") : ""))
            .filter(Boolean);
          out.push(parts.length ? `- ${first} — ${parts.join("; ")}` : `- ${first}`);
        }
        i++;
      }
      i--; // the for loop will advance past the last row
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

/** Keep the first `maxLines` lines of each fenced code block. */
export function shortenCodeBlocks(md: string, maxLines = 8): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let block: string[] | null = null;
  for (const line of lines) {
    if (block === null) {
      out.push(line);
      if (FENCE.test(line)) block = [];
      continue;
    }
    if (FENCE.test(line)) {
      const hidden = block.length - maxLines;
      out.push(...block.slice(0, maxLines));
      if (hidden > 0) out.push(`… (${hidden} more line${hidden > 1 ? "s" : ""}, see the full post)`);
      out.push(line);
      block = null;
      continue;
    }
    block.push(line);
  }
  if (block) out.push(...block); // unclosed fence: leave it alone
  return out.join("\n");
}

/** Remove inline Markdown: links keep their text, emphasis and code marks go. */
export function stripInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, "$1")
    .replace(/<((?:https?:)[^>\s]+)>/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?!\s)([^*]+?)\*(?!\w)/g, "$1$2")
    .replace(/(^|[^\w])_(?!\s)([^_]+?)_(?!\w)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Section {
  heading: string;
  paragraphs: string[];
  bullets: string[];
}

export interface Outline {
  intro: string[];
  sections: Section[];
}

/**
 * Read the shape of a post: the paragraphs before the first `## ` heading and,
 * for each `## ` section, its plain paragraphs and list items (inline Markdown
 * stripped). Code blocks, tables and quotes are skipped.
 */
export function outline(md: string): Outline {
  const result: Outline = { intro: [], sections: [] };
  let current: Section | null = null;
  let paragraph: string[] = [];
  let inFence = false;

  const flush = () => {
    if (paragraph.length) {
      const text = stripInline(paragraph.join(" "));
      if (text) (current ? current.paragraphs : result.intro).push(text);
    }
    paragraph = [];
  };

  for (const line of md.split("\n")) {
    if (FENCE.test(line)) {
      flush();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h2 = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (h2) {
      flush();
      current = { heading: stripInline(h2[1]!), paragraphs: [], bullets: [] };
      result.sections.push(current);
      continue;
    }
    if (/^\s*$/.test(line) || /^#{1,6}\s/.test(line) || /^\s*(---|\*\*\*)\s*$/.test(line)) {
      flush();
      continue;
    }
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      if (current) current.bullets.push(stripInline(item[1]!));
      continue;
    }
    if (/^\s*[|>]/.test(line)) {
      flush();
      continue;
    }
    paragraph.push(line.trim());
  }
  flush();
  return result;
}

/** Plain text of a whole post, for counting words. Code blocks are left out. */
export function plainText(md: string): string {
  const withoutCode = md.replace(/^\s*(```|~~~)[\s\S]*?^\s*\1\s*$/gm, " ");
  return withoutCode
    .split("\n")
    .map((l) => stripInline(l.replace(/^\s*(#{1,6}|[-*+]|\d+[.)]|>)\s+/, "").replace(/\|/g, " ")))
    .filter((l) => l && !/^:?-{3,}/.test(l))
    .join("\n");
}

/** Split text into sentences, keeping the end punctuation. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .reduce<string[]>((acc, s) => {
      const prev = acc[acc.length - 1];
      // Re-join false splits after abbreviations like "e.g." or "vs."
      if (prev && /(^|\s)(e\.g|i\.e|vs|etc)\.$/i.test(prev)) acc[acc.length - 1] = `${prev} ${s}`;
      else acc.push(s);
      return acc;
    }, []);
}
