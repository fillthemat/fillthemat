import { after } from "next/server";
import { attemptPendingForBooking } from "@/lib/email/deliveries";
import { bookSlot, findBookingByIdempotencyKey } from "@/lib/schedule/book-slot";
import { getSchoolForBooking } from "@/lib/schools/public";
import { emailBookingQuotaExceeded, recipientQuotaExceeded } from "@/lib/security/limits";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { createBookingHandler } from "./handler";

export const POST = createBookingHandler({
  getSchoolForBooking,
  verifyTurnstile,
  findBookingByIdempotencyKey,
  emailBookingQuotaExceeded,
  recipientQuotaExceeded,
  bookSlot,
  attemptPendingForBooking,
  runAfterResponse: after,
  // One JSON argument lets Vercel's production-log reader parse request IDs.
  logFailure: (record) => console.error(JSON.stringify(record)),
});
