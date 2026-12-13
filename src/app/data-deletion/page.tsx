import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = { title: `Data Deletion · ${COMPANY.brand}` };

export default function DataDeletionPage() {
  return (
    <LegalPage title="Data Deletion">
      <p>You can ask us to delete the personal information we hold about you at any time.</p>

      <h2>Prospects who messaged a school</h2>
      <p>
        Email <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> with the subject &quot;Delete
        my data&quot;. Include the school&apos;s name and the phone number or email you used. We
        delete your messages, contact details and bookings with that school within 30 days and
        confirm by reply.
      </p>

      <h2>Schools</h2>
      <p>
        Email us from the address on your account. We disconnect your WhatsApp Business account,
        delete its stored access token, and delete your school&apos;s data within 30 days. You can
        also remove {COMPANY.brand} from your WhatsApp Business account at any time in Meta Business
        Settings.
      </p>

      <h2>Data we must keep</h2>
      <p>We may keep limited records, such as invoices, where the law requires it.</p>
    </LegalPage>
  );
}
