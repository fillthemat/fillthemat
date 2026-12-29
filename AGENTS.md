<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Coding standards

Code review MUST read and apply [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Verification

Before opening a PR, run `bun run verify`. Then prove the change works in the
running app with the [verify skill](.claude/skills/verify/SKILL.md), and put
what you ran and saw in the PR body.

## Security

Read [docs/SECURITY.md](docs/SECURITY.md) before changing a public endpoint,
access rules, or anything that sends messages or spends money. This repository is
public: report a weakness privately, never in a commit, PR or issue.

## UI changes

Judge a UI change by the rendered page, not the code. Run `bun run ui:review`
and open the screenshots it writes to `test-results/ui-review/` for every page
you touched, at both widths. Fix what looks off before opening a PR. For a
page that needs more than a fix, run `bun run ui:redesign <page>` to get a
redesign from Juice 1, a design model, and rebuild what's worth keeping with
our components. See
"Review the rendered page" in [docs/dashboard-design-system.md](docs/dashboard-design-system.md).

## Local development

See [docs/local-development.md](docs/local-development.md).

## Agent skills

Install with `bun skills:install`.

### Issue tracker

Issues and specs live in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

Use the two contexts listed in `GLOSSARY-MAP.md`. See `docs/agents/domain.md`.

### Production logs

Production incidents, runtime logs, or Vercel auth recovery: read `docs/agents/production-logs.md` before retrieving or sharing logs.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
