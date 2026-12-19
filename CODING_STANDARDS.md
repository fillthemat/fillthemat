# Coding standards

## Where code belongs

**Keep related work together**:
Put shared business code in `src/lib/<area>`, such as `schedule` or `conversations`. Keep dashboard-only queries, actions and forms beside their page in `src/app`.

**Keep API routes focused**:
Routes in `src/app/api` check requests, call library functions and return responses. They must not import database code; `bun lint` checks this.
_Example_: `src/app/api/bookings/route.ts` → `src/lib/schedule/book-slot.ts`

**Separate database setup from business work**:
`supabase/schemas` holds declarative definitions and `supabase/migrations` holds generated migrations. `src/db/types.ts` holds generated Supabase types. Library functions and dashboard server code use Supabase clients; direct SQL connections are only for test fixtures and helpers. Booking checks and writes stay together in `book-slot.ts`.

**The assistant prepares; the platform books**:
The assistant proposes a Booking Intent or Lead Request, never a booking or lead. Enforce rules in code, not just instructions; keep school facts, trial offerings and open trial occurrences in instructions, and revalidate every booking in tools.
_Example_: `src/lib/ai/tools/prepare-booking.ts`

## Database migrations

Migration files are generated from the schema files in `supabase/schemas/`, using `pg-delta`. Follow this workflow when modifying the DB schema:

1. Add/update table, grant and policy files in `supabase/schemas/`; put invoker function bodies and execution grants in `supabase/schemas/functions/`, grouped by their primary table
2. Generate a migration file with `bun db:migrate:gen`
3. Apply migrations with `bun db:migrate:up`
4. Keep `src/db/types.ts` up-to-date with `bun db:typegen`

Production is applied by Supabase's GitHub integration: merging to `main` deploys new files in `supabase/migrations/` to the production database. Never push migrations to production by hand.

Review generated migrations for data moves: add transactional backfills before dropping moved columns. Application functions must use `SECURITY INVOKER`; enforce access with grants and RLS, and mutation invariants with constraints/triggers rather than privileged RPCs.

**Choose the smallest safe write path**:
Use supabase-js table writes when one table's rules are fully enforced by grants, RLS, constraints or triggers; optimistic-concurrency filters such as `updated_at` are fine. Use a Postgres function via `.rpc()` for statements that must commit together, row/advisory locks or `SKIP LOCKED` claims, race-prone read-then-write decisions, or domain failure codes. Owner actions use the cookie client and RLS; platform workflows use the server-only secret client after app-level access checks, with functions executable by `service_role` only. Compose atomic work through SQL function calls, never transactions passed between TypeScript modules.
_Examples_: offering edits and FAQ updates/deletes in `src/app/dashboard/settings/mutations.ts` (table writes); `src/app/dashboard/bookings/actions.ts` → `cancel_dashboard_booking` in `supabase/schemas/functions/bookings.sql` (RPC).

## Pages and UI

**Let pages assemble the screen**:
Pages and layouts in `src/app` load data and arrange the screen; nearby components handle page-specific UI. Put shared components in `src/components` and basic controls in `src/components/ui`.

**Change controls through variants**:
Use a control's `variant` for appearance changes; add new variants inside the control instead of restyling each use. `bun lint` checks shadcn styling and static classes.
_Example_: `src/components/ui/input.tsx`

**Build dashboard pages from the shared patterns**:
Owner dashboard pages share one shape, so a new page should look finished without new styling.

- Start every page with `PageHeader` (`src/components/dashboard/page-header.tsx`): a title, one sentence on what the page is for, and page-level actions on the right.
- Navigation lives in one place, the dashboard sidebar (`src/components/dashboard/nav.tsx`). Inside Settings it becomes the settings menu with a way back; add a category to `SECTIONS` in `src/app/dashboard/settings/sections.ts` with its group and description, and its icon in `SECTION_ICONS`, never a second sidebar.
- Lists sit in a bordered card (`rounded-lg border border-border bg-card`), with the primary Add action beside the list heading, not below the list.
- Empty lists use `EmptyPanel` (`src/components/dashboard/empty-panel.tsx`) and say what will appear there and how.
- Settings forms group fields with a titled `FieldGroup`, which renders as a card, and end with `SaveBar`, which stays pinned while the form scrolls. Dialog forms pass `onCancel`.
- Tables become card lists below `md`, so no page needs sideways scrolling on a phone.
- Icons come from `lucide-react`, sized by the parent control, with `aria-hidden="true"` when a text label is present.

## Quality checks

Before completing code changes, committing code, or opening a pull request, run:

- bun typecheck
- bun lint --fix
- bun fmt

## Everyday style

**Keep changes proportionate**:
Prefer the smallest change that solves the issue. State a reason in the PR body for each new dependency, new file over approximately 150 lines, or large lockfile change. These triggers need an explanation; they are not bans or reasons to split an implementation artificially.

**Use project commands**:
Use `bun run` scripts for project commands and Bun's native `bun lint` / `bun fmt` for linting and formatting; docs never show raw `bun scripts/...` or `bunx` commands.

**Follow the existing names**:
Use lowercase, hyphenated file and folder names, such as `book-slot.ts`; keep Next.js names such as `page.tsx` and `route.ts`. Use PascalCase for components and types, and camelCase for functions and variables.

**Keep types and validation with their owners**:
Export shared types from the file that defines the work; generated database types live in `src/db/types.ts`. Reuse Zod checks from `src/lib/validation.ts`, with chat checks in `src/lib/chat/requests.ts` and settings checks beside the settings page.

**Keep tests beside the code**:
Use `*.test.ts` for unit tests and `*.integration.test.ts` for database-backed tests. Shared test helpers and fixtures live in `src/test`; browser tests live in `e2e`.

**Keep failures visible**:
Return clear codes for expected failures, such as `slot_unavailable`. Rethrow unexpected errors rather than reporting success. Log unexpected errors as one line: `console.error(JSON.stringify({...}))`.
