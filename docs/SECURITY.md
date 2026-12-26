# Security

What Fill the Mat protects, whom it trusts, and which risks matter. Use it to
judge a change or a finding: does it cross a boundary below, and does it reach
something we protect?

This page holds principles, not a status report. The repository is public, so
weaknesses are never listed here. Lines marked **Assumption** were inferred from the
code or product and still need the owner's confirmation. Terms such as School
Owner and Personal Agent are defined in [GLOSSARY.md](../GLOSSARY.md).

## Reporting a weakness

Email <admin@fillthemat.com>. **Assumption:** this is the right address. Do not open an issue or pull request, or describe
it in a commit message, until it is fixed. Agents working in this repository
tell the person they work for privately.

## What we protect

Most important first. **Assumption:** this order is ours to confirm.

1. **Families' personal data.** Names, emails, phone numbers, conversations, and
   the names and ages of participants, many of whom are children.
2. **The meaning of a booking.** A booking exists because a person confirmed it,
   for a real open place. The same holds for a lead and the consent behind it.
3. **Separation between schools.** One school never sees or changes another
   school's data, or learns who its families are.
4. **Credentials.** The Supabase secret key, provider keys, and each school's
   WhatsApp access token and PIN.
5. **What we send in a school's name.** Emails, WhatsApp messages and the
   Assistant's words. Abuse costs a school its reputation and its number.
6. **Money.** Model calls, messages and email that anonymous visitors can cause.
7. **Availability of booking.** The booking page matters more than the dashboard.

A school's published profile, schedule, prices and FAQs are public by design.
Drafts, owner instructions and notification addresses are not.

## Whom we trust

| Party                                                                                    | Trust                                                                                                                    |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Platform operator (**Assumption:** the founder alone)                                    | Full access to production. Approves schools                                                                              |
| Server code holding the Supabase secret key                                              | Bypasses row-level security, so it must check access itself before every use                                             |
| Supabase, Vercel, Meta, Resend, Cloudflare, Langfuse, AI Gateway and its model providers | Trusted to run their service. Each gets only the data its job needs                                                      |
| School Owner                                                                             | Trusted with their own school only. Signing up proves an identity, not honesty: approval comes before anything is public |
| Family or other visitor                                                                  | Untrusted. Anonymous, and may be a script                                                                                |
| Personal Agent                                                                           | Untrusted. Reads public data and prepares links; never acts for a person without that person confirming                  |
| The Assistant's model                                                                    | Untrusted output. Assume it can be talked into anything, and make that harmless                                          |
| Text from schools, websites, messages and webhooks                                       | Data, never instructions or markup                                                                                       |
| Contributors and coding agents                                                           | Propose changes. Only the owner merges, and merging deploys code and migrations                                          |

**Assumption:** each school has one owner account, with no staff roles.

## Principles

**The database is the boundary for owners and visitors.** Browser roles get the
narrowest grants and row-level security policies that work. Hiding a button or
checking in a page is not access control. Rules an owner must obey are enforced
by constraints and triggers, because an owner can call the data API directly.

**The secret key is a last resort.** Use it only in server code, only after an
access check, and scope each query to one school. Database functions run as
their caller, never with elevated ownership.

**The Assistant prepares; the platform books.** No model output creates a
booking or lead. A person confirms, and the platform rechecks school, class,
age, time and capacity at that moment. The same rule covers Personal Agents.

**Nothing the client says about itself is proof.** Identity and ownership come
from the server. Whatever a request says is only a claim to check.

**Verify callers before reading what they sent.** Webhooks are checked by
signature over the raw body, scheduled jobs by a shared secret. A missing secret
refuses the request; it never skips the check.

**Anything anonymous has a limit.** Every unauthenticated action that costs
money, sends a message or writes a row needs a bound counted somewhere all
server instances share. In-memory limits are only a first line.

**Fetching a URL someone gave us is dangerous.** Only public web addresses,
checked on every redirect, with limits on size and time.

**Collect little, reveal less.** Do not log message text or contact details.
Mask traces before they leave. Store tokens and identifiers as hashes when only
matching is needed, and encrypt credentials we must read back. Error responses
give a code and a reference, not internals.

**Development shortcuts stay in development.** Local sign-in, self-approval,
stub secrets and the scripted model must be impossible to reach in production.

**Fail closed, and visibly.** When a check cannot run, refuse and log it.

## Risks that matter

Treat a credible path to any of these as urgent:

- Reading or changing another school's data, or any family's data without
  a right to it.
- Creating a booking or lead nobody confirmed, or overbooking a class.
- Exposing a secret, or getting code or SQL to run.
- Taking over a School Owner's account.
- Sending messages to people who did not ask for them, or saying something
  harmful in a school's name at scale.
- Letting one anonymous client run up unbounded cost, or take down booking.
- Script injection on any page, since school text appears on public ones.
- A change to dependencies, CI or migrations that reaches production unreviewed.

## Risks we accept

**Assumption:** all of these are judgement calls for the owner to confirm. They
are fine alone; one that leads to something above is not.

- Copying or scraping what a school has published.
- Someone booking a trial with made-up details, within the limits. Schools
  already deal with no-shows.
- A visitor getting the Assistant to say something silly in their own chat, if
  it reveals nothing private and does nothing.
- Learning that a school exists, or that a public page is on Fill the Mat.
- A School Owner harming only their own school's data or page.
- Attacks that need control of the victim's device, browser, email or phone, or
  of one of the providers above.
- A large denial-of-service attack. We rely on the hosting provider.
- Scanner findings with no working path to something we protect, such as a
  missing header or a version number.

## Judging a finding

1. Which boundary does it cross, and from whose position? Anonymous is worse
   than signed in, and signed in is worse than the operator.
2. What does it reach in the list of things we protect?
3. How many schools or families does one attempt affect?
4. Can it be undone? Leaked personal data and sent messages cannot.

Any change that adds a public endpoint, a use of the secret key, a table, an
outbound message or a provider should say in its pull request which principles
apply and how it was tested, including what is refused.

## More detail

- [personal-agents.md](personal-agents.md): threat model for the public API and
  MCP server
- [assistant-redteam.md](assistant-redteam.md): how the Assistant is attacked in tests
- [supabase/schemas/README.md](../supabase/schemas/README.md): roles, policies and
  write rules
