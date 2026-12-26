---
name: verify
description: Prove a fillthemat change works end to end in the running local app. Use before opening a PR, after a fix, or when asked to verify, test or confirm that something works.
---

# Verify a change

Passing checks show the code is consistent. Verifying shows the change does
what was asked: you ran it, looked at the result, and saw the old behaviour
fail where there was one. Finish with evidence, not "should work".

## 1. Say what would prove it

Before running anything, write one or two sentences: the person affected (a
family, a School Owner, a Personal Agent), what they do, and what they and the
database should show afterwards. For a bug, reproduce it first. A proof that
also passes without the change proves nothing.

## 2. Run the checks

```bash
bun run verify             # types, lint, format, unit tests
bun run test:integration   # needs the local stack (step 3)
```

After a failure, rerun only what failed while you fix it. For one file, use
`bun run test <path>` or `bun run test:integration <path>`.

## 3. Start the app

```bash
bun run setup    # local Supabase, migrations, seed, .env.local
bun run dev      # leave running in the background
```

Use the origin in `.env.local` (`NEXT_PUBLIC_SITE_URL`). Sign in as
`owner@local.test` with the "Local email auth" form; the school is
`/s/openmat`, unpublished until you publish it from the dashboard
(`?preview=1` shows it to the owner). Everything runs against the local stack.
Never verify against production, a real school or a real phone number.

## 4. Exercise what you changed

| You changed                             | Prove it with                                                                                                                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Booking, schedule, capacity, emails     | `bun run verify:booking`: books as a family in a browser, cancels as the owner, and checks the booking, seat count and emails                                                                                                                 |
| A page or component                     | `bun run ui:review`, then open the screenshots in `test-results/ui-review/` for each page you touched, at both widths                                                                                                                         |
| A dashboard flow                        | `bun run test:e2e e2e/<area>.spec.ts`, plus a new or extended case for the change                                                                                                                                                             |
| Web chat, the Assistant's prompt, tools | A chat on `/s/openmat?preview=1`; `src/lib/ai/*.test.ts` and `redteam.integration.test.ts`. Without a Gateway token the model is scripted and never proposes a booking, so say that model behaviour is untested                               |
| WhatsApp                                | Publish the school, copy `src/test/fixtures/whatsapp/text-inbound.json` outside the repo, give it a new message `id` (a repeated one is ignored), then `bun run whatsapp:replay --fixture <absolute path>` and read the reply in the database |
| An API route, the public API or MCP     | `curl` the local origin: the success case and each refusal you touched                                                                                                                                                                        |
| Schema, grants, policies, SQL functions | `bun run db:migrate:gen` reports no changes left; an integration test acts as the role concerned and shows that others are refused                                                                                                            |
| Access or tenant isolation              | Repeat the action signed out and as another school's owner. Both must be refused. See [docs/SECURITY.md](../../../docs/SECURITY.md)                                                                                                           |

If nothing fits, write a throwaway `e2e/scratch.spec.ts`, run it and delete it.
If it would have caught the bug, keep it as a real test instead.

Check the stored result as well as the page:

```bash
psql "$SUPABASE_DB_URL" -c "select status, start_at from bookings order by created_at desc limit 3"
```

`SUPABASE_DB_URL` is in `.env.local`. Read the dev server's output too: an
error logged behind a page that looks right is a failure.

## 5. Try to break it

Try the input most likely to fail: empty, repeated, someone else's ID, a full
class, an age outside the range. Then undo the change (`git stash`) and check
that your proof fails without it.

## 6. Report

Put this in the PR body:

- What you ran and what you saw, with numbers before and after where there are any.
- Screenshots of changed pages, from local seed data only.
- What you could not verify and why. Never describe a skipped, stubbed or
  scripted step as tested.

The repository is public. If you find a security weakness, leave it out of
commits, PRs and issues and tell the owner privately.

## When something doesn't run

- **Specs change the seed data.** `settings.spec.ts` leaves Kids BJJ (4-9)
  with a youngest age of 7, and a spec that times out can leave a logo or
  class half edited. Check the data before you blame your change.
- **30-second Playwright timeouts** against `bun run dev` are usually slow page
  loads added up. Pass `--timeout 120000` before treating one as a bug.
- **`Script not found "lint"`** means Bun isn't the canary that `mise.toml`
  asks for. If mise can't download it, get it from npm:
  `npm install --prefix /tmp/bun-canary @oven/bun-linux-x64@canary`, then put
  `/tmp/bun-canary/node_modules/@oven/bun-linux-x64/bin` first in `PATH`.
- **No Docker and running as root** (cloud sessions): create a system user with
  `useradd --system --user-group supabase-postgres` and set
  `SUPABASE_NATIVE_POSTGRES_USER=supabase-postgres` for `bun run setup`.
- **Playwright's browser is missing:** set `PLAYWRIGHT_CHROMIUM_PATH` to an
  installed Chromium, such as `/opt/pw-browsers/chromium` in cloud sessions.
- **Cloudflare is blocked:** bookings fail on the CAPTCHA check. Start the app
  with `BUN_OPTIONS="--preload=./scripts/verify-booking/offline-turnstile.ts" bun run dev`.
  `verify:booking` then stubs the widget too and says so. Report the CAPTCHA
  as untested.
