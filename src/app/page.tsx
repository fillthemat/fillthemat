import { ArrowRight, CalendarCheck, Check, MessageCircle, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { DashboardDemo } from "@/components/marketing/dashboard-demo";
import { PhoneChatDemo } from "@/components/marketing/phone-chat-demo";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { getCurrentSchool } from "@/lib/auth/current-school";
import { getCurrentUser } from "@/lib/auth/current-user";
import { COMPANY } from "@/lib/company";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "A prospect asks",
    body: "From your ad, your booking page or your school's WhatsApp number. Classes, ages, gear, parking: your assistant answers right away from your own details, day or night.",
  },
  {
    title: "They book a trial",
    body: "The assistant offers real open trial times. One tap picks a slot, and a persistent Book Trial button is there for anyone who'd rather not chat.",
  },
  {
    title: "You see who's coming",
    body: "Every booking lands in your dashboard with the family's details. After class, mark who showed up. Questions it can't book become leads for you to call.",
  },
];

const COMPARISON = [
  { before: "Contact forms go into a void", after: "Questions answered instantly" },
  { before: "DMs wait until after class", after: "A trial time picked in the same chat" },
  { before: "You chase people by hand", after: "Confirmations and reminders go out for you" },
  { before: "You find out at the door", after: "You see who's coming before class" },
];

// No pricing or self-serve plan yet: interested schools book a demo by email.
const DEMO_HREF = `mailto:${COMPANY.email}?subject=${encodeURIComponent("Fill the Mat demo")}`;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; next?: string }>;
}) {
  const params = await searchParams;
  if (params.code) {
    const callback = new URLSearchParams();
    callback.set("code", params.code);
    if (params.next) callback.set("next", params.next);
    redirect(`/auth/callback?${callback.toString()}`);
  }

  const user = await getCurrentUser();
  if (user) {
    const school = await getCurrentSchool();
    redirect(school ? "/dashboard" : "/onboarding");
  }

  return (
    <div className="flex min-h-full flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/" aria-label="Fill the Mat home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-2">
            <a
              href="#how-it-works"
              className="hidden rounded-full px-3 py-2 text-muted-foreground hover:text-foreground md:inline"
            >
              How it works
            </a>
            <a
              href="#why"
              className="hidden rounded-full px-3 py-2 text-muted-foreground hover:text-foreground md:inline"
            >
              Why Fill the Mat
            </a>
            <Link
              href="/sign-in"
              className="rounded-full px-3 py-2 font-semibold text-foreground hover:bg-muted"
            >
              Sign in
            </Link>
            <a
              href="/sign-in"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 font-bold text-primary-foreground hover:bg-brand/90"
            >
              Get started
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 -z-10 h-[38rem] bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_65%)]"
          />
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pt-14 pb-20 md:px-8 md:pt-24 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="flex flex-col gap-7">
              <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
                <span className="size-1.5 rounded-full bg-brand" />
                For martial arts schools
              </p>
              <h1 className="text-[2.75rem] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl">
                Turn martial arts interest into booked trial classes.
              </h1>
              <p className="max-w-xl text-lg text-pretty text-muted-foreground">
                Give your school a branded AI assistant on its own booking page and WhatsApp number.
                It answers prospects the moment they ask, books their trial class, and shows you
                who&apos;s coming.
              </p>
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg">
                    <Link href="/sign-in">
                      Set up your school
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <a href={DEMO_HREF}>Book a demo</a>
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Set up in minutes. Prospects never need an account.
                </p>
              </div>
            </div>
            <PhoneChatDemo />
          </div>
        </section>

        <section aria-label="Channels" className="border-y border-border bg-card/60">
          <ul className="mx-auto grid w-full max-w-6xl gap-px px-5 sm:grid-cols-3 md:px-8">
            {[
              { icon: Sparkles, label: "Your branded booking page" },
              { icon: MessageCircle, label: "Your school's WhatsApp number" },
              { icon: CalendarCheck, label: "One dashboard of who's coming" },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3 py-5 text-sm font-semibold">
                <Icon aria-hidden="true" className="size-5 text-brand" />
                {label}
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className="scroll-mt-16">
          <div className="mx-auto w-full max-w-6xl px-5 py-24 md:px-8">
            <p className="text-xs font-bold tracking-[0.16em] text-brand uppercase">How it works</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-extrabold tracking-tight text-balance md:text-5xl">
              From first message to booked trial class.
            </h2>
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6"
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-sm font-extrabold text-brand">
                    {index + 1}
                  </span>
                  <h3 className="text-xl font-bold tracking-tight">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="dashboard-heading" className="border-t border-border">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="flex flex-col gap-5">
              <p className="text-xs font-bold tracking-[0.16em] text-brand uppercase">
                Your dashboard
              </p>
              <h2
                id="dashboard-heading"
                className="text-4xl leading-[1.05] font-extrabold tracking-[-0.03em] text-balance md:text-5xl"
              >
                Know who&apos;s on the mat before class.
              </h2>
              <p className="max-w-md text-lg text-pretty text-muted-foreground">
                Every booked trial lands in one list with the family&apos;s details. Mark who showed
                up after class, and call back the leads your assistant couldn&apos;t book.
              </p>
            </div>
            <DashboardDemo />
          </div>
        </section>

        <section id="why" className="scroll-mt-16 border-t border-border">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-24 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-brand uppercase">
                Why Fill the Mat
              </p>
              <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-balance md:text-5xl">
                DMs sit unread. Forms go cold.
              </h2>
              <p className="mt-5 max-w-md text-lg text-muted-foreground">
                Interest fades in hours, usually while you&apos;re on the mat teaching. Fill the Mat
                keeps the conversation going until a trial time is booked.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border">
              <div className="grid grid-cols-2 bg-card text-xs font-bold tracking-wide uppercase">
                <p className="px-5 py-3 text-muted-foreground">Without</p>
                <p className="border-l border-border px-5 py-3 text-brand">With Fill the Mat</p>
              </div>
              <ul>
                {COMPARISON.map((row) => (
                  <li key={row.before} className="grid grid-cols-2 border-t border-border text-sm">
                    <p className="flex gap-2.5 px-5 py-4 text-muted-foreground">
                      <X aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {row.before}
                    </p>
                    <p className="flex gap-2.5 border-l border-border bg-brand-soft/40 px-5 py-4 font-semibold">
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
                      {row.after}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="px-5 pb-24 md:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 overflow-hidden rounded-3xl bg-brand px-6 py-14 text-primary-foreground md:flex-row md:items-center md:justify-between md:px-14">
            <div>
              <h2 className="text-4xl font-extrabold tracking-tight text-balance md:text-5xl">
                Fill the mat.
              </h2>
              <p className="mt-3 max-w-md text-lg font-medium text-primary-foreground/80">
                We&apos;ll walk you through it and set up your booking page and assistant with you.
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
              <a
                href={DEMO_HREF}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-background px-6 text-sm font-bold text-foreground hover:bg-background/90"
              >
                Book a demo
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
              <p className="text-sm font-medium text-primary-foreground/80">
                Or email{" "}
                <a href={DEMO_HREF} className="font-bold underline underline-offset-4">
                  {COMPANY.email}
                </a>
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
