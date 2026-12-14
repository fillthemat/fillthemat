import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { getCurrentSchool } from "@/lib/auth/current-school";
import { requireUser } from "@/lib/auth/current-user";
import { listTimezones } from "@/lib/timezones";
import { OnboardingForm } from "./onboarding-form";

export const dynamic = "force-dynamic";
// Reading a school website runs several model steps inside a server action.
export const maxDuration = 300;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const school = await getCurrentSchool();
  if (school) redirect("/dashboard");

  const params = await searchParams;
  const timezones = listTimezones();

  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <div className="flex items-center justify-between gap-2 text-xs text-page-400">
        <span className="min-w-0 truncate">Signed in as {user.email}</span>
        <SignOutButton />
      </div>
      <h1 className="text-3xl font-semibold">Create your school</h1>
      <p className="text-sm text-page-400">
        This creates an unpublished school. Publishing happens after approval and a completed
        preview.
      </p>
      {params.error ? (
        <p className="text-sm text-destructive">
          {params.error === "slug" ? "That public URL is taken." : "Check the form and try again."}
        </p>
      ) : null}
      <OnboardingForm timezones={timezones} defaultEmail={user.email} />
    </main>
  );
}
