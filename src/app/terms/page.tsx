import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = { title: `Terms of Service · ${COMPANY.brand}` };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are an agreement between {COMPANY.legalName} (&quot;{COMPANY.brand}&quot;) and
        the martial arts school using our service. By creating an account or connecting a WhatsApp
        number, you agree to them.
      </p>

      <h2>The service</h2>
      <p>
        {COMPANY.brand} provides an AI assistant that answers prospects for your school on the web
        and on WhatsApp, and books trial classes into your schedule. The assistant can make
        mistakes, so keep your school details accurate and review bookings in your dashboard.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Give accurate information about your school, schedule and pricing.</li>
        <li>
          Follow the WhatsApp Business Terms and Commerce Policy, and message only people who
          contacted you or agreed to hear from you.
        </li>
        <li>
          Pay Meta directly for WhatsApp conversation charges billed to your WhatsApp account.
        </li>
        <li>Keep your account secure and don&apos;t use the service for anything unlawful.</li>
      </ul>

      <h2>Your data</h2>
      <p>
        Your school&apos;s data and your prospects&apos; information belong to you. We use them only
        to run the service, as described in our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>WhatsApp connection</h2>
      <p>
        When you connect WhatsApp, you authorize {COMPANY.brand} to send and receive messages and
        manage message templates on your WhatsApp Business account. You can disconnect at any time
        by emailing us or removing {COMPANY.brand} in Meta Business Settings.
      </p>

      <h2>Availability and liability</h2>
      <p>
        We provide the service as is and work to keep it available, but we don&apos;t guarantee it
        will be uninterrupted. To the extent the law allows, our total liability is limited to the
        amount you paid us in the 12 months before a claim.
      </p>

      <h2>Ending the service</h2>
      <p>
        You can stop using {COMPANY.brand} at any time. We may suspend accounts that break these
        terms or Meta&apos;s policies.
      </p>

      <h2>Changes and law</h2>
      <p>
        We&apos;ll post changes on this page and update the date above. These terms are governed by
        the laws of {COMPANY.jurisdiction}. Questions:{" "}
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
      </p>
    </LegalPage>
  );
}
