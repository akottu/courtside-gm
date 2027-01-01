/**
 * Site-wide facts the legal pages, llms.txt and structured data share.
 * CONTACT_EMAIL must be an inbox someone reads (privacy and deletion requests go there).
 */
export const SITE_URL = "https://www.courtsidegm.com";
export const SITE_NAME = "Courtside GM";
export const CONTACT_EMAIL = "support@courtsidegm.com";
/** Where the mode trailers and Reels are posted. */
export const SOCIAL_LINKS = [
  { label: "Instagram", icon: "instagram", href: "https://www.instagram.com/courtsidegmgame/" },
  { label: "YouTube", icon: "youtube", href: "https://www.youtube.com/@zoltaba" },
] as const;
/** When the privacy policy and terms last changed. */
export const LEGAL_UPDATED = "January 1, 2027";
/** The rules and FAQ page. */
export const RULES_HREF = "/rules";
/** The one Privacy & Terms page (the privacy policy is its #privacy part). */
export const TERMS_HREF = "/terms";
export const PRIVACY_HREF = "/terms#privacy";
