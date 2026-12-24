import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = { title: `Privacy Policy · ${COMPANY.brand}` };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        {COMPANY.legalName} (&quot;{COMPANY.brand}&quot;, &quot;we&quot;) runs an AI booking
        assistant that helps martial arts schools answer prospects and book trial classes on the web
        and on WhatsApp. This policy explains what we collect, why, and the choices you have.
      </p>

      <h2>Who is responsible for your data</h2>
      <p>
        For school owners and staff who use our dashboard, we decide how your account data is used.
        For prospects who chat with a school, the school decides how your information is used, and
        we process it on the school&apos;s behalf to run the assistant.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          School accounts: your name and email from Google or Facebook sign-in, and the school
          details you enter, such as schedule, pricing, FAQs and branding.
        </li>
        <li>
          Prospects: messages you send to a school through the web chat or WhatsApp, your WhatsApp
          phone number and profile name, and details you give to book a trial class, such as name,
          email and who is attending.
        </li>
        <li>
          WhatsApp connection: when a school connects its WhatsApp Business account, we receive its
          account ID, phone number ID, display number and an access token from Meta. We store the
          token encrypted.
        </li>
        <li>
          Technical data: basic logs, such as request times and error codes, to keep the service
          secure and working.
        </li>
        <li>
          Site usage: which pages are visited, the site or campaign a visit came from, and the
          visitor&apos;s country, browser and device type. We measure this without cookies.
        </li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>
          To answer prospects on a school&apos;s behalf and book, confirm and remind about trial
          classes.
        </li>
        <li>To show schools their leads, bookings and conversations in the dashboard.</li>
        <li>To see how many people visit our site and which pages they use.</li>
        <li>To prevent abuse, fix problems and improve the assistant&apos;s answers.</li>
      </ul>
      <p>
        We don&apos;t sell personal information, use it for advertising, or use WhatsApp data for
        anything other than providing the service to the school you contacted.
      </p>

      <h2>Service providers</h2>
      <p>We share data only with providers that help us run the service:</p>
      <ul>
        <li>Meta (WhatsApp Business Platform) to send and receive WhatsApp messages</li>
        <li>Supabase for our database and sign-in</li>
        <li>
          Vercel for hosting, visit statistics and its AI Gateway, which routes requests to
          Anthropic&apos;s AI models
        </li>
        <li>Langfuse to monitor the quality of the assistant&apos;s answers</li>
        <li>Resend to send booking emails</li>
        <li>Cloudflare Turnstile to block bots</li>
        <li>Google and Meta (Facebook) for account sign-in</li>
      </ul>
      <p>Some of these providers process data outside Canada, including in the United States.</p>

      <h2>How long we keep it</h2>
      <p>
        We keep data while the school&apos;s account is active. When a school closes its account or
        we receive a verified deletion request, we delete the related personal information within 30
        days, except records we must keep by law.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask to see, correct or delete your personal information. Prospects can also ask the
        school directly. See <Link href="/data-deletion">how to delete your data</Link>, or email{" "}
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. On WhatsApp, you can stop messages
        at any time by blocking the school&apos;s number.
      </p>

      <h2>Contact</h2>
      <p>
        {COMPANY.legalName}, {COMPANY.jurisdiction}
        {COMPANY.address ? `, ${COMPANY.address}` : ""}.{" "}
        <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
      </p>
    </LegalPage>
  );
}
