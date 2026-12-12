import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth";

const ALLOWED_TYPES = ["email", "recovery"] as const;
type ConfirmType = (typeof ALLOWED_TYPES)[number];

function isConfirmType(value: string | null): value is ConfirmType {
  return ALLOWED_TYPES.includes(value as ConfirmType);
}

// Target of the links in the Confirm signup and Reset password emails.
// Works even if the email is opened in another browser or device (no PKCE).
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = safeNextPath(searchParams.get("next"));

  if (tokenHash && isConfirmType(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) redirect(next);
  }

  redirect("/login?error=confirm");
}
