import { redirect } from "next/navigation";
import { ContinueWithFacebook } from "@/components/continue-with-facebook";
import { ContinueWithGoogle } from "@/components/continue-with-google";
import { SiteFooter } from "@/components/site-footer";
import { getCurrentSchool } from "@/lib/auth/current-school";
import { getCurrentUser } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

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
    <>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
        <p className="text-sm tracking-eyebrow text-page-500 uppercase">Fillthemat</p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Turn martial arts interest into booked trial classes.
        </h1>
        <p className="max-w-xl text-lg text-page-400">
          Give every school a branded AI concierge and a persistent Book Trial path. Prospects
          confirm a timeslot. You see who is coming.
        </p>
        <p className="max-w-xl text-page-400">
          Prospects can chat on your booking page or message your school&apos;s own WhatsApp number.
          The assistant answers questions about classes, offers trial times and sends confirmations
          and reminders.
        </p>
        <div className="flex flex-col items-start gap-3">
          <ContinueWithFacebook />
          <div className="flex items-center gap-3 text-xs text-page-500">
            or
            <ContinueWithGoogle />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
