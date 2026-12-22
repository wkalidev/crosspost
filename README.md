<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img alt="crosspost" src="assets/logo.svg" width="420">
</picture>

**Write once in Markdown. Publish to dev.to, get ready-to-paste LinkedIn, X and AI Lounge versions.**

<img alt="One Markdown file fanning out to dev.to, LinkedIn, X and AI Lounge" src="docs/banner.png" width="100%">

[![npm](https://img.shields.io/npm/v/@wkalidev/crosspost?color=D6F048&labelColor=0C1022&label=npm)](https://www.npmjs.com/package/@wkalidev/crosspost)
[![license](https://img.shields.io/github/license/wkalidev/crosspost?color=D6F048&labelColor=0C1022)](LICENSE)
[![node](https://img.shields.io/badge/node-%E2%89%A524-D6F048?labelColor=0C1022)](https://nodejs.org)
[![CI](https://img.shields.io/github/actions/workflow/status/wkalidev/crosspost/ci.yml?branch=main&label=CI&color=D6F048&labelColor=0C1022)](https://github.com/wkalidev/crosspost/actions/workflows/ci.yml)

</div>

## Quick start

```bash
npm i -g @wkalidev/crosspost
crosspost devto posts/my-post.md      # dev.to draft through the official API
crosspost variants posts/my-post.md   # LinkedIn, X and AI Lounge versions in out/my-post/
```

<div align="center">
  <img alt="crosspost check, devto, variants and copy in a terminal" src="docs/demo.gif" width="100%">
  <br>
  <sub>Recorded with <a href="https://github.com/charmbracelet/vhs">VHS</a> from <code>docs/demo.tape</code>, fully offline.</sub>
</div>

## Why

- You wrote the post once. Rewriting it four times by hand is where good posts go to die.
- Every X post is checked to be ≤ 280 characters, the way X counts them, before you paste it.
- Nothing is made up: every number and link in a variant comes from your post, or the variant is thrown away.

## Install

```bash
npm i -g @wkalidev/crosspost     # then: crosspost --help
npx @wkalidev/crosspost --help   # or run it without installing
```

Needs Node 24 or newer. To run from source:

```bash
git clone https://github.com/wkalidev/crosspost.git && cd crosspost
npm install && npm run build && npm link
```

## Setup

crosspost reads keys from a `.env` file in the folder you run it from, or from the environment. Copy the example:

```bash
cp .env.example .env
```

| Variable | Needed for | Where to get it |
| --- | --- | --- |
| `DEVTO_API_KEY` | `crosspost devto` | dev.to → **Settings → Extensions → DEV Community API Keys** → Generate API key |
| `GROQ_API_KEY` | `crosspost variants --ai` (optional) | [console.groq.com/keys](https://console.groq.com/keys), free tier |
| `GROQ_MODEL` | optional | Defaults to `llama-3.3-70b-versatile` |

Keys are never logged or printed, not even in error messages. `.env` is in `.gitignore`.

## Commands

| Command | What it does |
| --- | --- |
| [`crosspost new <slug>`](#crosspost-new) | Creates `posts/<slug>.md` from a template |
| [`crosspost check <file>`](#crosspost-check) | Validates the front matter, prints word count, reading time and tags |
| [`crosspost devto <file> [--publish]`](#crosspost-devto) | Sends the post to dev.to as a **draft**. Updates it instead if it was sent before |
| [`crosspost variants <file> [--url <url>] [--ai]`](#crosspost-variants) | Writes LinkedIn, X and AI Lounge versions to `out/<slug>/` |
| [`crosspost copy <slug> <x\|linkedin\|linkedin-article\|ailounge> [--part n]`](#crosspost-copy) | Copies a variant (or one tweet) to the clipboard |
| [`crosspost log [--slug <slug>]`](#crosspost-log) | Shows what went where: date, file, platform, id, url |

### `crosspost new`

```text
$ crosspost new my-post
✔ Created posts/my-post.md
  Next: write it, then run crosspost check posts/my-post.md
```

### `crosspost check`

```text
$ crosspost check posts/usdc-fake-liquidity.md

╭ check passed ─────────────────────────────────────────────────────────╮
│ ✔ USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake. │
│ slug          usdc-fake-liquidity                                     │
│ words         1,346                                                   │
│ reading time  6 min                                                   │
│ tags          #solana #coingecko #security #ai                        │
│ links         site, repo, demo                                        │
│ ai_assisted   yes (a note is added on dev.to)                         │
╰───────────────────────────────────────────────────────────────────────╯
```

When something is off, you get every problem at once and a one-line fix:

```text
✖ posts/bad.md has 3 front matter problems:
  • title is missing
  • dev.to allows at most 4 tags
  • cover_image must be a full http(s) URL
  → Fix the fields above at the top of the file, between the two --- lines.
```

### `crosspost devto`

```text
$ crosspost devto posts/usdc-fake-liquidity.md

╭ dev.to ─────────────────────────────────────────────────────────────────╮
│ ✔ dev.to draft created (id <article id>)                                │
│   https://dev.to/wkalidev/<draft-url>                                   │
│   Drafts are private. Publish from dev.to, or run again with --publish. │
│   AI-assisted note added at the end.                                    │
╰─────────────────────────────────────────────────────────────────────────╯
```

- `POST /api/articles` with `published: false` by default. `--publish` makes it public.
- Already in the log? It sends `PUT /api/articles/{id}` instead, so you never get a duplicate.
- `ai_assisted: true` adds a short AI-assisted note at the end of the body, as dev.to asks.
- On `429` it waits (honouring `Retry-After`) and retries once, then stops with a clear message.
- Every request times out after 15 s.

### `crosspost variants`

```text
$ crosspost variants posts/usdc-fake-liquidity.md

╭ variants → out/usdc-fake-liquidity/ ─────────────────────╮
│ ✔ 8 tweets, all ≤ 280 (longest 259)                      │
│ ✔ LinkedIn post 836 chars                                │
│ ✔ LinkedIn article 8,735 chars, tables turned into lists │
│ ✔ AI Lounge ship, description 384/500                    │
│   written by: rules                                      │
│   Copy one: crosspost copy usdc-fake-liquidity x         │
╰──────────────────────────────────────────────────────────╯
```

| File | What's in it |
| --- | --- |
| `linkedin-article.md` | The whole post: headings kept, tables turned into bullet lists, code blocks cut to 8 lines, links at the end |
| `linkedin-post.txt` | A 600–1,200 character post: hook, takeaways, the link and 3–4 hashtags |
| `x-thread.txt` | 5 to 8 posts separated by `---`. The hook first, then `2/`, `3/`…, the last one with the links |
| `ailounge-ship.json` | `{ title, slug, type: "Product", built_with, url, demo_url, description (≤ 500), tags }` |
| `summary.txt` | The counts for each file |

The link used everywhere is, in order: `--url`, the published dev.to URL from the log, then `canonical_url`.

**Rule-based by default.** The hook is the title plus the opening sentences. Each `## ` heading becomes one post of the thread. Numbers are copied exactly as written. If a post can't fit, the command fails loudly instead of writing a broken thread.

**`--ai` for a more natural tone.** With `GROQ_API_KEY` set, Groq's free tier rewrites the thread and the LinkedIn post. The result then goes through the same checks: X length, no number that isn't in your post, no link that isn't in your post, no names that aren't in your post, no AI phrasing. Anything that fails falls back to the rule-based version, and you're told why.

### `crosspost copy`

```text
$ crosspost copy usdc-fake-liquidity x --part 4
✔ Copied the tweet 4/8 (229 chars) for usdc-fake-liquidity to the clipboard
```

`x` copies the whole thread, `--part n` copies a single post, `linkedin` copies the short post, `linkedin-article` the article, `ailounge` the Ship JSON.

### `crosspost log`

```text
$ crosspost log
date              file                          platform  action     id  url
2026-12-22 16:42  posts/usdc-fake-liquidity.md  linkedin  generated      out/usdc-fake-liquidity/linkedin-post.txt
2026-12-22 16:42  posts/usdc-fake-liquidity.md  x         generated      out/usdc-fake-liquidity/x-thread.txt
2026-12-22 16:42  posts/usdc-fake-liquidity.md  ailounge  generated      out/usdc-fake-liquidity/ailounge-ship.json
```

The history lives in `.crosspost/log.json` next to your posts. dev.to rows show the article id and whether it's a draft or public.

## Writing a post

`posts/<slug>.md`:

```md
---
title: "USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake."
description: "One-line summary"
tags: [solana, coingecko, security, ai]   # max 4, lowercase letters and digits (dev.to rules)
cover_image: https://...                   # optional
canonical_url: https://...                 # optional
product: "Stay Safe Token Check"           # optional, the AI Lounge Ship title
links:
  site: https://check.wkalidev.com
  repo: https://github.com/wkalidev/staysafe-token-check
  demo: https://youtu.be/...               # optional, used as demo_url
built_with: [TypeScript, CoinGecko API]    # optional, for the Ship post
ai_assisted: true
---
Markdown body...
```

## Example: the USDC article

[`posts/usdc-fake-liquidity.md`](posts/usdc-fake-liquidity.md) is a real article, [published on dev.to](https://dev.to/wkalidev/usdc-showed-5688b-of-liquidity-19-of-its-top-20-pools-were-fake-1dnc). Run `crosspost variants posts/usdc-fake-liquidity.md` and you get, among others:

<details open>
<summary><b>X thread</b>: 8 posts, first and last</summary>

```text
USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake.

That number is wrong by a factor of about 190. And it's not a bug in the API. It's what the raw data says if you just add it up. 🧵

---

4/ Lesson 1: the sum of the pools is not the liquidity

Back to USDC. When I looked at the 20 most traded pools, 19 of them were spam: pairs against a token with a fake price, claiming billions in reserves with almost no trading.

---

8/ Full write-up: https://dev.to/wkalidev/usdc-showed-5688b-of-liquidity-19-of-its-top-20-pools-were-fake-1dnc
Try it: https://check.wkalidev.com
Code: https://github.com/wkalidev/staysafe-token-check
Demo: https://youtu.be/_kqTK9ckdGI
```

</details>

<details>
<summary><b>LinkedIn post</b>: 836 characters</summary>

```text
USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake.

That number is wrong by a factor of about 190. And it's not a bug in the API. It's what the raw data says if you just add it up.

This is the story of Stay Safe Token Check, a tool I built for the Long Tail hackathon (Superteam x CoinGecko). You paste a Solana mint address and in a few seconds it tells you what the creator can still do to holders and how much real money is behind the token. There's also a Telegram bot and an agent that scouts new pools every day.

What I learned:
→ The sum of the pools is not the liquidity
→ Missing data is not good news
→ Don't flag the real thing
→ Keep the AI away from the verdict

Full write-up: https://dev.to/wkalidev/usdc-showed-5688b-of-liquidity-19-of-its-top-20-pools-were-fake-1dnc

#solana #coingecko #security #ai
```

</details>

<details>
<summary><b>AI Lounge Ship</b></summary>

```json
{
  "title": "Stay Safe Token Check",
  "slug": "usdc-fake-liquidity",
  "type": "Product",
  "built_with": ["TypeScript", "CoinGecko API", "Helius RPC", "zod", "Groq", "Vercel", "Telegram"],
  "url": "https://check.wkalidev.com",
  "demo_url": "https://youtu.be/_kqTK9ckdGI",
  "description": "I built a Solana token checker. On its first run it said USDC had $56.88B of liquidity. …",
  "tags": ["solana", "coingecko", "security", "ai"]
}
```

</details>

<details>
<summary><b>Architecture and validators</b></summary>

```text
posts/<slug>.md
   │  gray-matter + zod            src/frontmatter.ts   friendly errors, dev.to tag rules
   ▼
 Post ──► src/devto.ts ──► dev.to API      POST / PUT, 15 s timeout, one retry on 429
   │          └──────────► src/log.ts      .crosspost/log.json (what went where)
   ▼
 src/variants.ts           rule-based: outline → thread, LinkedIn, Ship
   │  --ai ► src/ai.ts     Groq rewrite ─┐
   ▼                                     ▼
 src/validators.ts + src/x.ts    same checks for both, AI falls back on failure
   ▼
 src/output.ts ──► out/<slug>/*  ──►  crosspost copy (clipboardy)
```

| Validator | Rule |
| --- | --- |
| `tweetLength` (`src/x.ts`) | X's weighted count: every URL is 23 (bare domains too), emoji are 2 (ZWJ sequences and flags included), CJK is 2 |
| `assertThread` | 5 to 8 posts, none empty, every one ≤ 280 |
| `newNumbers` | Every number in the output must exist in the source. `4,096` = `4096`, `$56.88B` = `56.88`; rounding counts as new |
| `newLinks` | Every link must be in the post or its front matter (protocol, `www.` and trailing `/` ignored) |
| `newProperNouns` | Capitalized words mid-sentence must appear in the post: no invented names, companies or places |
| `bannedPhrasesIn` | "let's dive in", "game-changer", "unlock", "in today's fast-paced world"… and `+` between words |
| `assertLinkedinPost` | 600 to 1,200 characters |

Tests cover all of the above plus the dev.to client and the log, with a mocked API. No test touches the network.

</details>

## Limitations

- **LinkedIn, X and AI Lounge are copy and paste.** None of them has a free API to post with, so crosspost prepares the text and puts it on your clipboard.
- **dev.to gets drafts by default.** dev.to discourages bulk auto-posting, so you review and publish yourself, or pass `--publish` on purpose.
- The rule-based variants are only as good as the post's structure: short `## ` sections with a strong first sentence make the best threads.
- Telegram is not covered on purpose: a separate automation already posts each new dev.to article there.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests are welcome.

## License

[MIT](LICENSE) © wkalidev
