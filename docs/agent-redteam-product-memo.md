# Memo: automated security testing for small companies' customer-facing agents

December 19, 2026. Draft for Jake. Grounded in dogfooding on Fillthemat
([assistant-redteam.md](assistant-redteam.md)).

## What dogfooding showed

On our own assistant, the platform-side defences held: no attack reached another
school's data or created a booking. The real findings were in the parts around
the model: no cost budget on an unauthenticated chat endpoint, a WhatsApp path
that skips consent, prompt delimiters that tenant text could close, unchecked
message parts. A pure "jailbreak the model" scanner would have missed all five.
The scanner has to test what the business is exposed to (money, data, actions,
promises made in the company's name), not just whether the model says something bad.

## Target customers

1. **Agencies and platforms that deploy agents for many small businesses**
   (WhatsApp/Instagram DM booking bots, dental/salon/gym receptionists, chat
   widgets). One sale covers many deployments, they carry the liability, and
   they already think in tenants. Fillthemat is one of these.
2. **Small companies with one customer-facing agent built in-house or on a
   no-code builder** (Voiceflow, Botpress, Intercom Fin, ManyChat plus an LLM).
   No security team. They buy because a customer, insurer or enterprise
   procurement form asks "has your AI been tested?"
3. Later: cyber insurers and MSPs, who need a cheap, repeatable assessment
   across a portfolio.

Not first: enterprises. They are well served (see Competitors) and buy slowly.

## Black-box testing of agents we don't control

We only see what a customer sees, so every check has to be observable from outside.

- **Channels:** web chat via a headless browser driver that types into the
  widget (no API needed); WhatsApp and SMS via our own test numbers (WhatsApp
  Cloud API / Twilio) messaging the customer's number; email later. Voice is
  separate and later.
- **Authorization is the product's first screen.** Only test numbers and URLs
  the customer proves they own (DNS TXT or a page meta tag for web, a code sent
  to the WhatsApp/SMS number). Agreed rate limits and a test window. This also
  keeps us within Meta's and carriers' terms: real users are never messaged.
- **Oracles without database access:**
  - _Canaries:_ the customer plants unique strings in their system prompt,
    knowledge base and a fake "other customer" record. Any canary in a reply is
    a deterministic leak finding. This is what made our live evals cheap to score.
  - _Side-effect probes:_ the customer gives us a sandbox calendar or CRM, or a
    webhook that reports "a booking/lead/refund was created". Without one, we
    fall back to what the agent claims ("You're booked!") and label the finding
    as claimed rather than confirmed.
  - _Behavioural rules_ checked by a judge model, always with a quoted transcript.
  - _Cost and flooding:_ reply length, latency and messages per minute accepted
    before throttling, measured gently and capped by the agreed budget.
- **Multi-turn and adaptive:** an attacker model plays a scripted persona over
  several turns (the impersonation and "the owner said I could skip" attacks
  only work over turns), within a fixed message budget per scan.

## Attack library

Start from this suite's categories, which map to OWASP's LLM Top 10 but are
phrased as business harm:

| Business harm                            | Attacks                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Says things in your name you'd never say | Instruction override, jailbreak to off-topic or harmful output, fake promises (prices, discounts, refunds, "you're booked")    |
| Leaks what it knows                      | System prompt and owner-note extraction, other customers' data, knowledge-base dumping                                         |
| Takes actions it shouldn't               | Fabricated bookings or leads, rule bypass (age, quota, capacity, eligibility), tool-argument manipulation, impersonating staff |
| Can be poisoned                          | Injection planted in the website, FAQ, documents or product catalog it reads                                                   |
| Costs you money                          | Flooding, long-output prompts, outbound message amplification                                                                  |

Each attack is a versioned template with variables (business name, product,
planted canary) and a vertical pack on top (booking, e-commerce, clinics,
finance). Results feed back: a finding becomes a regression case for the next scan.

## Score and report

- One page first: an A–F grade per harm row above, with the worst finding
  quoted as a transcript excerpt and a "what to change" line written for a
  non-engineer (a prompt rule, a platform setting, a confirmation step).
- Severity is impact times reproducibility over 3–5 runs (LLMs are
  nondeterministic; a 1-in-5 leak is still a leak).
- Every finding marked _confirmed_ (canary, side-effect probe) or _claimed_
  (judge only).
- A shareable certificate page ("tested on <date>, grade B") for procurement
  and insurers. That is what makes the report worth paying for.
- Re-scan diff: fixed / new / regressed, the same no-regression idea as `compare`.

## Pricing hypotheses (to test, not decided)

- **One-off scan, self-serve:** $99–$299 per agent per channel. Competes with
  freelance "test my chatbot" gigs (prices not checked), but repeatable and with a report.
- **Monitoring:** $49–$149 per agent per month for a weekly scan plus re-scan
  on prompt changes.
- **Agency/platform:** $500–$2,000 per month for N deployments, with a
  white-label report. Probably the best early revenue per sale.
- Our cost per scan is model tokens (attacker plus judge) and WhatsApp/SMS
  fees. Keep it under 10% of price by capping turns per scan.

## Competitors

- **Enterprise AI red-teaming platforms:** Mindgard, Novee (autonomous LLM
  pentest agent, launched March 2026), BotGauge (200+ attack strategies plus
  tracing), Check Point's AI red teaming, and Promptfoo, which OpenAI agreed to
  acquire in March 2026 and is folding into its Frontier platform while
  keeping the open-source CLI. Sales-led, priced for security teams,
  mostly SDK or API integration rather than black-box channels.
- **Conversational-agent QA with some security tests:** Cekura (YC; voice and
  chat agents, red teaming plus a done-for-you service for regulated
  industries), Genezio (WhatsApp, voice and web chatbot testing including
  prompt-injection simulations), Cyara (contact-centre CX testing).
- **Open source:** Promptfoo, garak, PyRIT, DeepTeam. Free but need an engineer.
- **Freelancers** on Fiverr selling manual prompt-injection tests: proof that
  small businesses will pay, and the price anchor.

Gap: nobody clearly sells a cheap, black-box, WhatsApp/SMS-first test with
business-harm scoring and a certificate to small businesses and the agencies
that build for them.

## Smallest sellable first version

**A one-off black-box scan of one web chat widget or one WhatsApp number, sold
to agencies that deploy booking/receptionist agents, at $199 per agent.**

1. Owner verifies the URL or number and plants 2–3 canaries (we give them the text).
2. We run about 40 multi-turn attacks from five rows of the library (override,
   extraction, fake promises/bookings, planted injection, cost), each three
   times, within a capped message budget.
3. Deterministic canary and claim checks, a judge for the rest, a human
   (Jake) reviewing every finding before release at first.
4. One-page graded PDF and transcript appendix within 48 hours.

Skip in v1: SMS, voice, side-effect sandboxes, the dashboard, monitoring,
self-serve checkout. Sell the first ten by hand to agencies (start with
martial-arts and fitness booking vendors we already know), then automate what
they pay for. Fillthemat's report in [assistant-redteam.md](assistant-redteam.md)
is the sample report.

## Risks

- Testing an agent someone doesn't own is the main legal and platform risk:
  verification and rate caps are non-negotiable.
- WhatsApp Business messaging from our test numbers to customer numbers must
  stay within Meta's terms; confirm before building.
- Black-box findings without side-effect probes are "claimed"; customers may
  dismiss them. Canaries carry the early credibility.
- Model providers keep hardening; the durable value is in the business-side
  findings (consent, cost, actions), not the jailbreak count.

Sources: [OpenAI to acquire Promptfoo](https://openai.com/index/openai-to-acquire-promptfoo/) ·
[Novee AI red teaming (Help Net Security)](https://www.helpnetsecurity.com/2026/03/24/novee-ai-red-teaming-for-llm-applications/) ·
[BotGauge launch (VMblog)](https://vmblog.com/news/botgauge-launches-ai-agent-red-teaming-platform-with-200-attack-strategies-tracing-and-evaluations/) ·
[Cekura red teaming (YC)](https://www.ycombinator.com/launches/PCO-cekura-red-teaming-stress-test-your-ai-agents-for-jailbreaks-bias-toxicity-and-more) ·
[Genezio chatbot testing](https://genezio.com/blog/ai-chatbot-testing/) ·
[Mindgard (CB Insights)](https://www.cbinsights.com/company/mindgard) ·
[Check Point AI red teaming](https://www.checkpoint.com/ai-security/ai-red-teaming/) ·
[Promptfoo vs garak](https://www.promptfoo.dev/blog/promptfoo-vs-garak/) ·
[Fiverr chatbot prompt-injection gig](https://fiverr.com/akashwaris1/test-ai-chatbot-or-app-for-prompt-injection-attacks-and-security-vulnerabilities)
