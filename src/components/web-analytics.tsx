"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analytics-url";

function redactUrl(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: analyticsUrl(event.url) };
}

/** Counts page views in Vercel Web Analytics, without cookies. */
export function WebAnalytics() {
  return <Analytics beforeSend={redactUrl} />;
}
