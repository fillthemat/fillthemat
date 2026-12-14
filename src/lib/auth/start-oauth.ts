import { createClient } from "@/lib/supabase/browser";

export type OAuthProvider = "google" | "facebook";

const SCOPES: Record<OAuthProvider, string> = {
  google: "openid email profile",
  // Owners need an email for onboarding and notifications, so Facebook must share it.
  facebook: "email public_profile",
};

export async function startOAuth(provider: OAuthProvider, next: string): Promise<void> {
  const supabase = createClient();
  const redirectTo = new URL("/auth/callback", window.location.origin);
  redirectTo.searchParams.set("next", next);
  await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: redirectTo.toString(), scopes: SCOPES[provider] },
  });
}
