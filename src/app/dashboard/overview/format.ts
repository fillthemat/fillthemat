export type ConversionDisplay = {
  /** Visible metric value: a percentage, or an em dash when undefined. */
  value: string;
  /** Scope / evidence line under the value. */
  evidence: string;
  defined: boolean;
};

/**
 * Booking conversion is converted / eligible, all time.
 * Zero eligible sessions is undefined (`—`), not 0%. A 0% figure is only shown
 * when there were eligible sessions and none converted. Values above 100% are
 * not clamped — that would hide a broken calculation.
 */
export function formatBookingConversion(
  convertedSessions: number,
  eligibleSessions: number,
): ConversionDisplay {
  if (eligibleSessions <= 0) {
    return {
      value: "—",
      evidence: "No visits to your live page yet",
      defined: false,
    };
  }
  return {
    value: formatRate(convertedSessions, eligibleSessions),
    evidence: `${convertedSessions} of ${eligibleSessions} ${eligibleSessions === 1 ? "visit" : "visits"} booked a trial · All time`,
    defined: true,
  };
}

/**
 * A share as a percentage rounded to one decimal, never clamped. The overview and
 * the weekly owner report both use it so the same counts read the same way.
 * Callers handle a zero denominator, which is undefined rather than 0%.
 */
export function formatRate(numerator: number, denominator: number): string {
  const rounded = Math.round((numerator / denominator) * 100 * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function formatCountLabel(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}
