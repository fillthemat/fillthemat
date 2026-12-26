import { NextResponse } from "next/server";
import { returnUrl } from "@/lib/auth/return-url";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const cookieNext = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("fillthemat_next="))
    ?.slice("fillthemat_next=".length);
  const next = url.searchParams.get("next") ?? (cookieNext ? decodeURIComponent(cookieNext) : null);

  if (!code) {
    return NextResponse.redirect(new URL("/auth/error", url.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/auth/error", url.origin));
  }
  const response = NextResponse.redirect(returnUrl(next, url.origin));
  response.cookies.delete("fillthemat_next");
  return response;
}
