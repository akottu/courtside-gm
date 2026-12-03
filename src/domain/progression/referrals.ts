import { COINS } from "./coins";

/** A player's invite link: the site with ?ref=<username> (or their id when they have no username). */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}

/** The invite offer as players read it. */
export const INVITE_COPY = {
  you: COINS.REFERRAL_REWARD,
  friend: COINS.REFERRAL_WELCOME,
  max: COINS.MAX_PAID_REFERRALS,
};
