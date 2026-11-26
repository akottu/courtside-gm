import "server-only";
import { Resend } from "resend";
import { createServiceClient } from "@/lib/supabaseServer";
import { unsubscribeHeaders } from "@/lib/unsubscribe";

let resendInstance: Resend | null = null;

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!resendInstance) resendInstance = new Resend(key);
  return resendInstance;
}

/**
 * Send an email to a user by their user ID.
 * Looks up their email from Supabase auth, checks they have notifications on.
 * Fire-and-forget — never throws.
 */
export async function sendEmailToUser(
  userId: string,
  emailFn: (data: { displayName: string; email: string; userId: string }) => { subject: string; html: string },
): Promise<boolean> {
  try {
    const resend = getResend();
    if (!resend) return false;

    const supabase = createServiceClient();
    if (!supabase) return false;

    // Check user has notifications on and get their email
    const { data: user } = await supabase
      .from("notifiable_users")
      .select("id, display_name, email")
      .eq("id", userId)
      .maybeSingle();

    if (!user?.email) return false;

    const { subject, html } = emailFn({
      displayName: user.display_name as string,
      email: user.email as string,
      userId,
    });

    const fromAddress = process.env.RESEND_FROM ?? "Courtside GM <updates@courtsidegm.com>";
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: user.email as string,
      subject,
      html,
      headers: unsubscribeHeaders(process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com", userId),
    });

    if (error) {
      console.warn(`[email] Failed to send to ${userId}:`, error.message);
      return false;
    }

    return true;
  } catch (err) {
    console.warn(`[email] Error sending to ${userId}:`, err instanceof Error ? err.message : "unknown");
    return false;
  }
}
