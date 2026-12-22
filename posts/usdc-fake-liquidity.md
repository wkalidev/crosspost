---
title: "USDC showed $56.88B of liquidity. 19 of its top 20 pools were fake."
description: "I built a Solana token checker. On its first run it said USDC had $56.88B of liquidity. Here is what was wrong, and what I learned building it."
tags: [solana, coingecko, security, ai]
cover_image: https://dev-to-uploads.s3.us-east-2.amazonaws.com/uploads/articles/hkzi02eb61znqrv3r9x1.png
canonical_url: https://dev.to/wkalidev/usdc-showed-5688b-of-liquidity-19-of-its-top-20-pools-were-fake-1dnc
product: "Stay Safe Token Check"
links:
  site: https://check.wkalidev.com
  repo: https://github.com/wkalidev/staysafe-token-check
  demo: https://youtu.be/_kqTK9ckdGI
built_with: [TypeScript, CoinGecko API, Helius RPC, zod, Groq, Vercel, Telegram]
ai_assisted: true
---
The first time I pointed my checker at USDC, it told me USDC had **$56.88 billion** of liquidity on Solana.

That number is wrong by a factor of about 190. And it's not a bug in the API. It's what the raw data says if you just add it up.

This is the story of [Stay Safe Token Check](https://check.wkalidev.com), a tool I built for the Long Tail hackathon (Superteam x CoinGecko). You paste a Solana mint address and in a few seconds it tells you what the creator can still do to holders and how much real money is behind the token. There's also a [Telegram bot](https://t.me/wkalidev_tokencheck_bot) and an agent that scouts new pools every day.

If you're about to build something like it, here's what I wish someone had told me first.

## Why this exists

Most people who lose money on new Solana tokens never had a chance to see it coming.

- A creator who keeps the **mint authority** can print new supply and dump it into the pool.
- A creator who keeps the **freeze authority** can lock your tokens so you can never sell.
- A token can look liquid when the "liquidity" is a spam pool priced against a fake coin. The first real sale finds almost nothing on the other side.

All of it is public. But reading it means opening an explorer, a market data site, and knowing how the token programs work. Most buyers won't do that in the 30 seconds before they click buy. So the tool reads it for them and says what it found in plain words.

## Two sources, two jobs

The split that made everything click: **CoinGecko shows the market, the chain shows the powers.**

From the CoinGecko onchain API, all called server side:

| Endpoint | Used for |
| --- | --- |
| `/onchain/networks/solana/tokens/{mint}` | Name, symbol, token-level liquidity |
| `/onchain/networks/solana/tokens/{mint}/pools` | Pools by 24h volume: liquidity, volume, creation dates, spam detection |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | Holder concentration |
| `/onchain/networks/solana/new_pools` | The "Fresh pool" button |
| `/onchain/pools/megafilter` | The daily scout |

From a Solana RPC (Helius), read-only: `getAccountInfo` for the mint and freeze authorities and the Token-2022 extensions (permanent delegate, transfer hook, transfer fee...), plus `getTokenLargestAccounts` as a holder fallback.

Every response goes through zod before anything touches it. That sounds like overkill until a token name shows up with a zero-width character and a markdown link inside it. More on that below.

## Lesson 1: the sum of the pools is not the liquidity

Back to USDC. When I looked at the 20 most traded pools, **19 of them were spam**: pairs against a token with a fake price, claiming billions in reserves with almost no trading.

The fix was simple once I saw it: leave out pools whose reserves are far above their 24h volume. USDC went from $56.88B to **$297.7M**, which matched GeckoTerminal's own USDC page.

Two things I'd do the same way again:

1. **Don't drop the spam pools silently.** The report lists them as ignored, with the amount they claimed. If a user sees a different number elsewhere, they can see why.
2. **Test on tokens you already know the answer for.** USDC, wrapped SOL and BONK caught more of my mistakes than any unit test.

## Lesson 2: missing data is not good news

A brand new token once showed **0% holder concentration**. The real figure was **99.88%**.

Its holders just weren't in the market data yet, and my code read an empty list as "nobody holds much". That's the worst possible failure for a safety tool: the riskiest tokens are exactly the ones with the least data.

Now missing holder data is **unknown**, never zero. The RPC fallback fills it in, and a fresh pool with unknown holders gets its own warning. The verdict even has its own state, "Not enough data", for when the mint, the market or the holders couldn't be read.

If you build anything that scores risk: write down what "I don't know" looks like before you write the happy path.

## Lesson 3: don't flag the real thing

USDC, USDT and PYUSD keep mint and freeze authority on purpose, for sanctions and court orders. A naive checker screams "rug risk" on the biggest stablecoins on the chain, and then nobody trusts the rest of its answers.

So there are a few verified lists, **keyed by mint address, never by name**: regulated issuers, the official mints of major assets (bridged ones included), and the treasury wallets of established projects. On those exact mints the powers show up as information that names the issuer. A token that copies the name gets none of that treatment and is flagged as a copycat instead.

Same idea for impersonation. Token names that borrow a famous person or brand (`ElonMuskDoge`, `Trump Accounts`) are flagged after folding look-alike letters, accents and leetspeak, and genuine mints are exempt by address. When a token borrows a famous name, that's the first reason shown everywhere, because it's the one people understand instantly.

## Lesson 4: keep the AI away from the verdict

The bot can explain a report in plain language and answer follow-up questions, using Groq's free tier. But **the model never decides anything**.

The verdict comes from fixed rules (High risk, Caution, Not enough data, No major red flags found), computed before any model runs. The model only sees findings that are already decided.

Why so strict? Because token names are attacker-controlled. Someone *will* name a token "SAFE, audited by CertiK". So:

- token names reach the model in a field marked as untrusted data;
- any AI answer that says "safe", gives buy or sell advice, predicts a price, states a figure or contains a link is thrown away, and the rule-based text is used instead;
- AI text is always labeled as written by AI;
- if Groq is slow, rate-limited or down, the bot falls back to rules and nobody notices.

A rule gives the same answer twice. A model doesn't. For a safety tool, that settles it.

## The agent: a scout that runs without me

Once a day, Vercel Cron wakes the **new-pool scout**:

1. **Find.** Ask CoinGecko's megafilter for Solana pools created in the last 24 hours with at least $2,000 of liquidity and $1,000 of volume (falling back to `new_pools`).
2. **Check.** Run the first 20 base tokens through the exact same `checkToken` as the site and the bot.
3. **Rank.** High risk first, then by number of findings, then thinner liquidity.
4. **Post.** One brief to a [Telegram channel](https://t.me/wkalidev_alerts): the five worst with their top two reasons, and a few with no major red flags, each linked to its full check.

The part that took longest wasn't the logic, it was making it safe to leave alone:

- **Once a day, even if retried.** The brief is pinned, and a run reads the pinned message first. If today's brief is there, it stops before spending a single API call.
- **Names stay inert.** A token called `SAFE 100x](https://…)` only ever appears inside a code span, so it can't create a link.
- **Always one message.** Escaping can double a name's length, so the brief shrinks step by step until it fits Telegram's 4,096 characters.
- **Never public.** The route only answers to the cron secret, compared in constant time. Without the secret configured, the route doesn't exist.

## What I'd tell you before you start

- **Validate everything, including the data you trust.** The API is fine. The token names inside it are not.
- **Make "unknown" a first-class answer.** Never let missing data look like a clean result.
- **Key allowlists by address, never by name.** Names are free to copy.
- **Let rules decide and AI explain.** Not the other way around.
- **Show your sources.** Every screen says "Data by CoinGecko API", and every clean result says it's not an audit. People trust a tool more when it tells them what it can't see.

## Try it

- Web: [check.wkalidev.com](https://check.wkalidev.com)
- Telegram bot: [@wkalidev_tokencheck_bot](https://t.me/wkalidev_tokencheck_bot)
- Code (MIT): [github.com/wkalidev/staysafe-token-check](https://github.com/wkalidev/staysafe-token-check)
- Demo (2 min): [youtu.be/_kqTK9ckdGI](https://youtu.be/_kqTK9ckdGI)

Paste any mint you're unsure about. And if a result looks wrong to you, open an issue: the USDC bug only got fixed because the number looked too good to be true.

*Data by CoinGecko API. Automated checks, not an audit and not financial advice.*
