import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { formatCountLabel, formatRate } from "@/app/dashboard/overview/format";
import { sectionHref } from "@/app/dashboard/settings/sections";

/**
 * The weekly owner report. SQL (`enqueue_weekly_owner_reports`) freezes the
 * counts into the delivery payload; everything here is a pure function of that
 * payload, so a retry renders the same email. No model writes any of it: every
 * number in the email is a count from the payload.
 */
const funnelCounts = z.object({
  page_visits: z.number().int().nonnegative(),
  converted_visits: z.number().int().nonnegative(),
  web_chats: z.number().int().nonnegative(),
  whatsapp_chats: z.number().int().nonnegative(),
  leads: z.number().int().nonnegative(),
  bookings: z.number().int().nonnegative(),
  trial_classes: z.number().int().nonnegative(),
  attended: z.number().int().nonnegative(),
  no_shows: z.number().int().nonnegative(),
  cancelled: z.number().int().nonnegative(),
  unmarked: z.number().int().nonnegative(),
});

export const weeklyReportPayloadSchema = z.object({
  version: z.literal(1),
  timezone: z.string().min(1),
  week_start: z.string().min(1),
  week_end: z.string().min(1),
  current: funnelCounts,
  previous: funnelCounts,
  unbooked_leads: z.number().int().nonnegative(),
  active_class_times: z.number().int().nonnegative(),
  weekly_class_times: z.number().int().nonnegative(),
  empty_class_times: z.number().int().nonnegative(),
});

export type WeeklyReport = z.infer<typeof weeklyReportPayloadSchema>;
export type FunnelCounts = WeeklyReport["current"];

export type WeeklyFocusId =
  | "no_class_times"
  | "unbooked_leads"
  | "no_visits"
  | "visits_not_chatting"
  | "chats_not_booking"
  | "unmarked_attendance"
  | "empty_class_times"
  | "no_shows"
  | "keep_going";

export type WeeklyFocus = { id: WeeklyFocusId; title: string; detail: string; path: string };

/** Drop-off is only judged on enough traffic to mean something. */
export const DROP_OFF_RULES = {
  visitsToChats: { minimum: 10, healthyRate: 0.2 },
  chatsToBookings: { minimum: 5, healthyRate: 0.25 },
} as const;

/**
 * The single most useful thing to fix this week. Rules run in priority order
 * and the first that applies wins, so the same counts always pick the same focus.
 */
export function chooseWeeklyFocus(report: WeeklyReport): WeeklyFocus {
  const week = report.current;
  if (report.active_class_times === 0)
    return {
      id: "no_class_times",
      title: "Add a class time so families can book",
      detail:
        "Your page has no active trial class times, so nobody can book a trial right now. Add at least one class time.",
      path: sectionHref("schedule"),
    };
  if (report.unbooked_leads > 0)
    return {
      id: "unbooked_leads",
      title: `Follow up with ${formatCountLabel(report.unbooked_leads, "lead")} who ${report.unbooked_leads === 1 ? "hasn't" : "haven't"} booked`,
      detail:
        "They asked about a trial last week but haven't booked yet. A quick call or message today is the surest way to turn them into a booking.",
      path: "/dashboard/leads",
    };
  if (week.page_visits === 0)
    return {
      id: "no_visits",
      title: "Get your booking page in front of families",
      detail:
        "Nobody visited your booking page last week. Put your page link in your ads, social profiles and website.",
      path: "/dashboard",
    };
  const dropOff = biggestDropOff(week);
  if (dropOff) return dropOff;
  if (week.unmarked > 0)
    return {
      id: "unmarked_attendance",
      title: `Mark attendance for ${trialClasses(week.unmarked)}`,
      detail: "Mark each one as showed or no-show so you know who to follow up with about joining.",
      path: "/dashboard/bookings?filter=past&status=booked",
    };
  if (report.weekly_class_times >= 2 && report.empty_class_times * 2 >= report.weekly_class_times)
    return {
      id: "empty_class_times",
      title: `${report.empty_class_times} of ${report.weekly_class_times} class times had no trials`,
      detail:
        "Point your ads at the times that do fill, or pause the quiet ones so families see your best options first.",
      path: sectionHref("schedule"),
    };
  if (week.no_shows >= 2 && week.no_shows * 3 >= week.trial_classes)
    return {
      id: "no_shows",
      title: `Cut no-shows: ${week.no_shows} families didn't come`,
      detail:
        "A personal message the day before a trial class makes families much more likely to turn up.",
      path: "/dashboard/bookings?filter=upcoming&status=booked",
    };
  return {
    id: "keep_going",
    title: "Nothing urgent this week",
    detail: "Keep your booking page link in your ads and profiles so families keep finding you.",
    path: "/dashboard",
  };
}

function biggestDropOff(week: FunnelCounts): WeeklyFocus | null {
  const chats = week.web_chats + week.whatsapp_chats;
  const steps = [
    {
      ready: week.page_visits >= DROP_OFF_RULES.visitsToChats.minimum,
      rate: week.web_chats / week.page_visits,
      healthy: DROP_OFF_RULES.visitsToChats.healthyRate,
      focus: {
        id: "visits_not_chatting",
        title: "Most visitors leave without chatting",
        detail: `${formatRate(week.web_chats, week.page_visits)} of page visits started a chat. Check that your ad promises what your page offers, and that your welcome message asks a simple first question.`,
        path: sectionHref("agent"),
      },
    },
    {
      ready: chats >= DROP_OFF_RULES.chatsToBookings.minimum,
      rate: week.bookings / chats,
      healthy: DROP_OFF_RULES.chatsToBookings.healthyRate,
      focus: {
        id: "chats_not_booking",
        title: "Chats aren't turning into bookings",
        detail: `${formatCountLabel(week.bookings, "booking")} from ${formatCountLabel(chats, "chat")}. Read a few recent conversations and check your class times and trial details answer what families ask.`,
        path: sectionHref("offerings"),
      },
    },
  ] as const;
  // The step furthest below its healthy rate, relative to that rate.
  const worst = steps
    .filter((step) => step.ready && step.rate < step.healthy)
    .sort((a, b) => a.rate / a.healthy - b.rate / b.healthy)[0];
  return worst ? { ...worst.focus } : null;
}

function trialClasses(count: number): string {
  return `${count} ${count === 1 ? "trial class" : "trial classes"}`;
}

export function formatChange(current: number, previous: number): string {
  if (current === previous) return "same as the week before";
  return current > previous
    ? `up ${current - previous} from ${previous}`
    : `down ${previous - current} from ${previous}`;
}

export function ownerWeeklyReportEmail(
  school: { name: string },
  report: WeeklyReport,
  siteUrl: string,
) {
  const { current: week, previous } = report;
  const start = new Date(report.week_start);
  const lastDay = new Date(new Date(report.week_end).getTime() - 1);
  const range = `${formatInTimeZone(start, report.timezone, "EEE, MMM d")} to ${formatInTimeZone(lastDay, report.timezone, "EEE, MMM d")}`;
  const focus = chooseWeeklyFocus(report);
  const chats = week.web_chats + week.whatsapp_chats;
  const previousChats = previous.web_chats + previous.whatsapp_chats;

  const funnel = [
    `Page visits: ${week.page_visits} (${formatChange(week.page_visits, previous.page_visits)})`,
    `Chats started: ${chats} (${formatChange(chats, previousChats)}): ${week.web_chats} web chat, ${week.whatsapp_chats} WhatsApp`,
    `Leads: ${week.leads} (${formatChange(week.leads, previous.leads)})`,
    `Trial bookings made: ${week.bookings} (${formatChange(week.bookings, previous.bookings)})`,
    week.page_visits > 0
      ? `Visit to booking: ${formatRate(week.converted_visits, week.page_visits)} (${week.converted_visits} of ${formatCountLabel(week.page_visits, "visit")} booked a trial)`
      : null,
  ];
  const classes =
    week.trial_classes === 0
      ? "No trial classes were scheduled."
      : `${trialClasses(week.trial_classes)} scheduled: ${week.attended} attended, ${formatCountLabel(week.no_shows, "no-show")}, ${week.cancelled} cancelled, ${week.unmarked} not marked yet`;

  const text = `Here's how ${school.name} did on Fillthemat from ${range}.

THIS WEEK'S FOCUS
${focus.title}
${focus.detail}
${siteUrl}${focus.path}

YOUR FUNNEL (compared with the week before)
${funnel.filter(Boolean).join("\n")}

TRIAL CLASSES LAST WEEK
${classes}

Preview bookings you made yourself are not counted.

You get this summary every Monday. To stop it, turn off the weekly report in Settings: ${siteUrl}${sectionHref("profile")}

Fillthemat`;

  return {
    subject: `${school.name} last week: ${formatCountLabel(week.bookings, "trial booking")} from ${formatCountLabel(week.page_visits, "page visit")}`,
    text,
  };
}
