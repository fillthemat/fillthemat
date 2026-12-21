# Personal agents: public API, MCP server and discovery

A **Personal Agent** (see [GLOSSARY.md](../GLOSSARY.md)) is an AI such as ChatGPT or
Claude acting for a family, outside the school's control. Fill the Mat lets one
find schools, read their School Catalog and hand the family a **Booking
Confirmation Link**. It never lets one book.

Code: `src/lib/personal-agents/` (logic), `src/app/api/v1/`, `src/app/api/mcp/`,
`src/app/llms.txt/`, `src/app/openapi.json/` (thin routes).

## Surfaces

| Surface           | Path                                                    | Notes                                               |
| ----------------- | ------------------------------------------------------- | --------------------------------------------------- |
| Search schools    | `GET /api/v1/schools?query=&city=&country=&discipline=` | Approved, published schools with an active offering |
| School details    | `GET /api/v1/schools/{slug}`                            | Public profile fields and FAQs                      |
| Trial offerings   | `GET /api/v1/schools/{slug}/offerings`                  | Active offerings with weekly trial windows          |
| Open trial times  | `GET /api/v1/schools/{slug}/offerings/{id}/slots?age=`  | Same computation as Book Trial (`listOpenSlots`)    |
| Confirmation link | `POST /api/v1/schools/{slug}/booking-links`             | Writes nothing; returns a signed, 60-minute link    |
| MCP server        | `POST /api/mcp`                                         | Streamable HTTP, stateless JSON, same five tools    |
| Discovery         | `/llms.txt`, `/openapi.json`, JSON-LD on `/s/{slug}`    | JSON-LD only on published landing pages             |

`discipline` matches trial offering names and descriptions, since schools have
no discipline field. Catalog reads may be cached by the CDN for 60 seconds; open
trial times and links are `no-store`.

## Booking flow

1. The agent lists open trial times, then calls `create_booking_confirmation_link`
   (or `POST …/booking-links`) with `offeringId`, `slotId` and optionally
   `participantAge`. Any other field, such as an email, is refused.
2. The server rechecks the school, offering, age and slot against the live
   catalog, and signs `v1|slug|offeringId|slotId|expiry` with HMAC-SHA256 under an
   HKDF subkey of `SUPABASE_SECRET_KEY`. Nothing is stored.
3. The family opens `/s/{slug}?class=…&slot=…&link=…#book`. A valid, unexpired
   link whose slot is still open preselects the class and time in Book Trial;
   anything else is ignored and the page behaves as usual.
4. The family types their own details and confirms. That is the ordinary
   `/api/bookings` request: Turnstile, idempotency key, six bookings per email per
   school per day, outbound recipient quota, age check and capacity lock in
   `book_trial`. The link grants nothing the page would not already allow.

## Threat model

| Threat                                                       | Mitigation                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Prompt-injected or careless agent books without consent      | No API or tool books. The only write path is the human-confirmed Book Trial form behind Turnstile. Tool descriptions, MCP instructions, `/llms.txt` and the link response all say no booking exists until the family confirms.                                                                                                                                                                               |
| Agent collects and forwards a family's personal data         | Link requests are `.strict()` and refuse unknown fields; the link carries no personal data.                                                                                                                                                                                                                                                                                                                  |
| Spam bookings driven through links                           | Links are free to make but book nothing; each booking still needs a solved CAPTCHA and is subject to the per-email and per-recipient quotas and capacity. Link creation has a tighter rate limit (10/min/IP).                                                                                                                                                                                                |
| Forged or replayed links                                     | HMAC over school, offering, slot and expiry; constant-time compare; expiry capped at TTL + 5 minutes; tampering any field or swapping school invalidates it. A replayed valid link only preselects a form.                                                                                                                                                                                                   |
| Cross-school data access                                     | Every lookup starts from the school slug; offerings and slots are searched inside that school's catalog, so another school's offering ID returns `offering_not_found`.                                                                                                                                                                                                                                       |
| Private data exposure                                        | All reads use the anonymous publishable-key client (`createClient({ anonymous: true })`), so RLS shows only approved, published schools and active catalog rows whatever cookies arrive; queries also filter on publication. Responses are built from allow-listed fields. A unit test forbids the secret client, `school_settings`, booking/lead writers and any direct table but `schools` in this module. |
| Prompt injection from school-written text                    | Text fields are returned as data; MCP instructions and `/llms.txt` tell agents to treat them as information, not instructions. JSON-LD is escaped so text cannot close its `<script>`.                                                                                                                                                                                                                       |
| Scraping and load                                            | Data is already public on landing pages. Per-IP fixed-window limits (60 reads/min, 10 links/min), CDN caching of catalog reads, bounded paging (`limit` ≤ 50, `offset` ≤ 1000) and request-size limits.                                                                                                                                                                                                      |
| Browser-based abuse of MCP (DNS rebinding, cross-site calls) | `/api/mcp` refuses requests whose `Origin` is not the site. No cookies or sessions are used.                                                                                                                                                                                                                                                                                                                 |
| Agent fabricates a link to another site                      | Out of our control; `/llms.txt` and responses state that confirmation happens on the school's Fill the Mat page.                                                                                                                                                                                                                                                                                             |

**Rate limit caveat:** the limiter is in memory per server instance, a first
line against one client hammering one instance, not a global quota. The real
abuse controls stay in the database-counted booking quotas and Turnstile.

## Testing

Unit tests sit beside the code in `src/lib/personal-agents/*.test.ts`, including
adversarial cases for link forgery, expiry, cross-school slots, refused contact
fields, rate limiting, origin checks and module boundaries. `openapi.test.ts`
checks `/openapi.json` documents exactly the routes under `src/app/api/v1`.
