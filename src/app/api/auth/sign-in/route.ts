import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { absoluteUrl } from "@/lib/utils";

export async function GET() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: absoluteUrl("/auth/callback")
    }
  });

  if (error) {
    return NextResponse.redirect(absoluteUrl(`/?error=${encodeURIComponent(error.message)}`));
  }

  return NextResponse.redirect(data.url);
}
