import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { ContinueWithFacebook } from "@/components/continue-with-facebook";
import { ContinueWithGoogle } from "@/components/continue-with-google";
import { DevEmailAuth } from "@/components/dev-email-auth";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isDevEmailAuthEnabled } from "@/lib/dev-flags";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <div className="relative flex min-h-full flex-1 flex-col">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_70%)]"
      />
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-5 md:px-8">
        <Link href="/" aria-label="Fill the Mat home">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 pb-24">
        <div className="flex flex-col gap-3">
          <h1 className="text-4xl font-extrabold tracking-tight">Sign in</h1>
          <p className="text-muted-foreground">
            School owners sign in with Facebook or Google. Prospects never need an account.
          </p>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          {isDevEmailAuthEnabled() ? <DevEmailAuth /> : null}
          <ContinueWithFacebook className="w-full" />
          <ContinueWithGoogle className="w-full" />
        </div>
        <p className="text-sm text-muted-foreground">
          New to Fill the Mat? Continuing creates your account.{" "}
          <Link
            href="/"
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            See how it works
          </Link>
        </p>
      </main>
    </div>
  );
}
