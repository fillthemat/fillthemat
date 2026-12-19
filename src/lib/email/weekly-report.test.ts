import { describe, expect, it } from "vitest";
import {
  chooseWeeklyFocus,
  formatChange,
  type FunnelCounts,
  ownerWeeklyReportEmail,
  type WeeklyReport,
  weeklyReportPayloadSchema,
} from "./weekly-report";

const empty: FunnelCounts = {
  page_visits: 0,
  converted_visits: 0,
  web_chats: 0,
  whatsapp_chats: 0,
  leads: 0,
  bookings: 0,
  trial_classes: 0,
  attended: 0,
  no_shows: 0,
  cancelled: 0,
  unmarked: 0,
};

function report(
  current: Partial<FunnelCounts> = {},
  rest: Partial<Omit<WeeklyReport, "current">> = {},
): WeeklyReport {
  return {
    version: 1,
    timezone: "America/New_York",
    week_start: "2026-12-07T05:00:00+00:00",
    week_end: "2026-12-14T05:00:00+00:00",
    current: { ...empty, page_visits: 40, web_chats: 20, bookings: 10, ...current },
    previous: empty,
    unbooked_leads: 0,
    active_class_times: 4,
    weekly_class_times: 4,
    empty_class_times: 0,
    ...rest,
  };
}

describe("chooseWeeklyFocus", () => {
  it("puts a page nobody can book above everything else", () => {
    expect(chooseWeeklyFocus(report({}, { active_class_times: 0, unbooked_leads: 3 })).id).toBe(
      "no_class_times",
    );
  });

  it("asks for follow-up on leads that have not booked", () => {
    const focus = chooseWeeklyFocus(report({ page_visits: 0 }, { unbooked_leads: 1 }));
    expect(focus).toMatchObject({
      id: "unbooked_leads",
      title: "Follow up with 1 lead who hasn't booked",
      path: "/dashboard/leads",
    });
    expect(chooseWeeklyFocus(report({}, { unbooked_leads: 3 })).title).toBe(
      "Follow up with 3 leads who haven't booked",
    );
  });

  it("flags a week without visits", () => {
    expect(chooseWeeklyFocus(report({ page_visits: 0, web_chats: 0, bookings: 0 })).id).toBe(
      "no_visits",
    );
  });

  it("picks the step furthest below its healthy rate", () => {
    // 2 of 40 visits chatted (5%, a quarter of healthy); chats booked at 50%.
    expect(chooseWeeklyFocus(report({ web_chats: 2, bookings: 1 })).id).toBe("visits_not_chatting");
    // 20 of 40 visits chatted; 1 of 20 chats booked (5%, a fifth of healthy).
    expect(chooseWeeklyFocus(report({ web_chats: 20, bookings: 1 })).id).toBe("chats_not_booking");
    // WhatsApp chats count toward the chat-to-booking step.
    expect(
      chooseWeeklyFocus(report({ page_visits: 0, web_chats: 0, whatsapp_chats: 10, bookings: 0 }))
        .id,
    ).toBe("no_visits");
    expect(
      chooseWeeklyFocus(report({ page_visits: 5, web_chats: 0, whatsapp_chats: 10, bookings: 0 }))
        .id,
    ).toBe("chats_not_booking");
  });

  it("does not judge drop-off on too little traffic", () => {
    expect(chooseWeeklyFocus(report({ page_visits: 9, web_chats: 0, bookings: 0 })).id).toBe(
      "keep_going",
    );
    expect(chooseWeeklyFocus(report({ page_visits: 9, web_chats: 4, bookings: 0 })).id).toBe(
      "keep_going",
    );
  });

  it("falls through to attendance, empty class times and no-shows in that order", () => {
    expect(
      chooseWeeklyFocus(
        report({ unmarked: 2, no_shows: 3, trial_classes: 5 }, { empty_class_times: 4 }),
      ),
    ).toMatchObject({ id: "unmarked_attendance", title: "Mark attendance for 2 trial classes" });
    expect(
      chooseWeeklyFocus(report({ no_shows: 3, trial_classes: 5 }, { empty_class_times: 2 })),
    ).toMatchObject({ id: "empty_class_times", title: "2 of 4 class times had no trials" });
    expect(chooseWeeklyFocus(report({}, { empty_class_times: 1 })).id).toBe("keep_going");
    expect(chooseWeeklyFocus(report({ no_shows: 2, trial_classes: 6 })).id).toBe("no_shows");
    expect(chooseWeeklyFocus(report({ no_shows: 2, trial_classes: 7 })).id).toBe("keep_going");
  });
});

describe("formatChange", () => {
  it("states the week-over-week difference", () => {
    expect(formatChange(5, 5)).toBe("same as the week before");
    expect(formatChange(8, 5)).toBe("up 3 from 5");
    expect(formatChange(2, 5)).toBe("down 3 from 5");
  });
});

describe("ownerWeeklyReportEmail", () => {
  const data = report(
    {
      page_visits: 42,
      converted_visits: 3,
      web_chats: 9,
      whatsapp_chats: 3,
      leads: 4,
      bookings: 3,
      trial_classes: 6,
      attended: 3,
      no_shows: 1,
      cancelled: 1,
      unmarked: 1,
    },
    {
      previous: { ...empty, page_visits: 37, web_chats: 10, whatsapp_chats: 3, leads: 4 },
      unbooked_leads: 2,
    },
  );
  const email = ownerWeeklyReportEmail({ name: "Northside" }, data, "https://fillthemat.test");

  it("summarises the school's local week with week-over-week change", () => {
    expect(email.subject).toBe("Northside last week: 3 trial bookings from 42 page visits");
    expect(email.text).toContain("from Mon, Dec 7 to Sun, Dec 13.");
    expect(email.text).toContain("Page visits: 42 (up 5 from 37)");
    expect(email.text).toContain("Chats started: 12 (down 1 from 13): 9 web chat, 3 WhatsApp");
    expect(email.text).toContain("Leads: 4 (same as the week before)");
    expect(email.text).toContain("Trial bookings made: 3 (up 3 from 0)");
    expect(email.text).toContain("Visit to booking: 7.1% (3 of 42 visits booked a trial)");
    expect(email.text).toContain(
      "6 trial classes scheduled: 3 attended, 1 no-show, 1 cancelled, 1 not marked yet",
    );
    expect(email.text).toContain(
      "Follow up with 2 leads who haven't booked\nThey asked about a trial last week",
    );
    expect(email.text).toContain("https://fillthemat.test/dashboard/leads");
    expect(email.text).toContain("https://fillthemat.test/dashboard/settings");
  });

  it("only states numbers that come from the report", () => {
    const allowed = new Set<string>(["7", "13", "1"]); // the dates, 7.1%
    const counts = [
      ...Object.values(data.current),
      ...Object.values(data.previous),
      data.unbooked_leads,
      data.current.web_chats + data.current.whatsapp_chats,
      data.previous.web_chats + data.previous.whatsapp_chats,
    ];
    for (const value of counts) allowed.add(String(value));
    for (const [a, b] of [
      [42, 37],
      [12, 13],
      [3, 0],
    ] as const)
      allowed.add(String(Math.abs(a - b)));
    const stated = `${email.subject}\n${email.text}`.match(/\d+/g) ?? [];
    expect(stated.filter((number) => !allowed.has(number))).toEqual([]);
  });

  it("does not invent a conversion rate for a week without visits", () => {
    const quiet = ownerWeeklyReportEmail(
      { name: "Quiet" },
      report({ page_visits: 0, web_chats: 0, bookings: 0 }),
      "https://fillthemat.test",
    );
    expect(quiet.text).not.toContain("Visit to booking");
    expect(quiet.text).toContain("No trial classes were scheduled.");
    expect(quiet.text).toContain("Get your booking page in front of families");
  });
});

describe("weeklyReportPayloadSchema", () => {
  it("accepts the SQL payload and rejects anything else", () => {
    expect(weeklyReportPayloadSchema.safeParse(report()).success).toBe(true);
    expect(weeklyReportPayloadSchema.safeParse(null).success).toBe(false);
    expect(weeklyReportPayloadSchema.safeParse({ ...report(), version: 2 }).success).toBe(false);
    expect(
      weeklyReportPayloadSchema.safeParse({ ...report(), current: { ...empty, leads: -1 } })
        .success,
    ).toBe(false);
  });
});
