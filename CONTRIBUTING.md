# Contributing to crosspost

Thanks for helping. crosspost is small on purpose, so the bar for a change is: does it help someone write once and show up everywhere, without making things up?

## Setup

```bash
git clone https://github.com/wkalidev/crosspost.git
cd crosspost
npm install
npm run dev -- check posts/usdc-fake-liquidity.md
```

Node 24 or newer is required.

## Before you open a pull request

```bash
npm run lint && npm run typecheck && npm test
```

- Tests never touch the network. Pass a fake `fetchImpl` to `DevtoClient` or `rewriteWithAi`, like `tests/devto.test.ts` does.
- Keep commits small and use [conventional commit](https://www.conventionalcommits.org/) messages: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- If you change a command or an option, update the README table.

## Ground rules for generated text

These rules are enforced by `src/validators.ts`, so please don't weaken them:

- Never invent a number, a link or a name. Every number in a variant must be in the source post.
- No AI phrasing ("let's dive in", "game-changer", "unlock"…) and no `+` between words.
- Every X post is ≤ 280 characters, with each URL counted as 23.

## Rebuilding the artwork

```bash
npm run logo     # assets/*.svg and assets/icon.png
npm run banner   # docs/banner.png
```

Both scripts download Inter and JetBrains Mono (SIL Open Font License) into `scripts/.fonts/` the first time.

## Releasing

1. Bump `version` in `package.json` and commit `chore: release vX.Y.Z`.
2. Create a GitHub release with tag `vX.Y.Z`.
3. The `Release` workflow publishes to npm once the `NPM_TOKEN` secret exists.
