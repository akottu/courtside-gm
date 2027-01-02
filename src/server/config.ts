import "server-only";
import { EMAIL_FROM, SITE_URL } from "@/content/site";

/** The site's address for links the server writes (emails, unsubscribe headers): NEXT_PUBLIC_SITE_URL, else SITE_URL. */
export function siteAddress(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || SITE_URL).replace(/\/+$/, "");
}

/** Who the site's emails are from: RESEND_FROM, else EMAIL_FROM. */
export function emailFrom(): string {
  return process.env.RESEND_FROM || EMAIL_FROM;
}
