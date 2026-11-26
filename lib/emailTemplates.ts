import "server-only";

interface DailyEmailData {
  displayName: string;
  themeName: string;
  themeEmoji: string;
  themeDescription: string;
  challengeName: string;
  challengeTimeLeft: string;
  challengeRank?: number | null;
  siteUrl: string;
  userId?: string;
}

/**
 * Inline-styled HTML email matching the game's dark theme.
 * Email clients strip <style> and <link>, so everything is inline.
 */
export function dailyThemeEmail(data: DailyEmailData): { subject: string; html: string } {
  const {
    displayName,
    themeName,
    themeEmoji,
    themeDescription,
    challengeName,
    challengeTimeLeft,
    challengeRank,
    siteUrl,
    userId,
  } = data;
  const unsubUrl = userId ? `${siteUrl}/api/unsubscribe?uid=${encodeURIComponent(userId)}` : `${siteUrl}/profile`;

  const subject = `${themeEmoji} ${themeDescription}`;

  const rankLine = challengeRank
    ? `<p style="margin:4px 0 0;font-size:13px;color:#f59e0b;font-weight:700;">You're currently ${ordinal(challengeRank)}</p>`
    : `<p style="margin:4px 0 0;font-size:13px;color:#a3a3a3;">You haven't played this week yet</p>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;">

        <!-- Logo -->
        <tr><td style="padding-bottom:24px;text-align:center;">
          <span style="font-size:24px;font-weight:800;color:#f59e0b;letter-spacing:-0.5px;">Courtside GM</span>
        </td></tr>

        <!-- Greeting -->
        <tr><td style="padding-bottom:20px;text-align:center;">
          <p style="margin:0;font-size:16px;color:#ffffff;font-weight:600;">
            Hey ${displayName} 👋
          </p>
        </td></tr>

        <!-- Daily Theme Card -->
        <tr><td style="background:#171717;border:1px solid #262626;border-radius:16px;padding:24px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#f59e0b;">
            Today's Daily Draft
          </p>
          <p style="margin:0 0 8px;font-size:22px;font-weight:800;color:#ffffff;">
            ${themeEmoji} ${themeName}
          </p>
          <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;line-height:1.5;">
            ${themeDescription}
          </p>
          <a href="${siteUrl}/draft?category=${encodeURIComponent(themeName.toLowerCase().replace(/\s+/g, "-"))}&daily=1" style="display:inline-block;background:#f59e0b;color:#000000;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:12px;">
            Draft now
          </a>
        </td></tr>

        <!-- Weekly Challenge -->
        <tr><td style="padding-top:16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#171717;border:1px solid #262626;border-radius:16px;padding:20px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#f59e0b;">
                Weekly Challenge
              </p>
              <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#ffffff;">
                ${challengeName}
              </p>
              <p style="margin:0;font-size:12px;color:#737373;">
                ${challengeTimeLeft}
              </p>
              ${rankLine}
              <a href="${siteUrl}/#weekly" style="display:inline-block;margin-top:12px;background:transparent;color:#f59e0b;font-size:13px;font-weight:700;text-decoration:none;padding:8px 20px;border-radius:10px;border:1px solid #f59e0b;">
                Play the challenge
              </a>
            </td></tr>
          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding-top:32px;text-align:center;border-top:1px solid #1f1f1f;">
          <p style="margin:16px 0 0;font-size:11px;color:#404040;line-height:1.6;">
            <a href="${unsubUrl}" style="color:#737373;text-decoration:underline;">Unsubscribe</a>
            &nbsp;·&nbsp;
            <a href="${siteUrl}/profile" style="color:#737373;">Manage preferences</a>
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html };
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ---------------------------------------------------------------------------
// Shared email wrapper
// ---------------------------------------------------------------------------

function emailWrap(displayName: string, siteUrl: string, body: string, userId?: string): string {
  const unsubUrl = userId ? `${siteUrl}/api/unsubscribe?uid=${encodeURIComponent(userId)}` : `${siteUrl}/profile`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;">
        <tr><td style="padding-bottom:24px;text-align:center;">
          <span style="font-size:24px;font-weight:800;color:#f59e0b;letter-spacing:-0.5px;">Courtside GM</span>
        </td></tr>
        <tr><td style="padding-bottom:20px;text-align:center;">
          <p style="margin:0;font-size:16px;color:#ffffff;font-weight:600;">Hey ${displayName} 👋</p>
        </td></tr>
        ${body}
        <tr><td style="padding-top:32px;text-align:center;border-top:1px solid #1f1f1f;">
          <p style="margin:16px 0 0;font-size:11px;color:#404040;line-height:1.6;">
            <a href="${unsubUrl}" style="color:#737373;text-decoration:underline;">Unsubscribe</a>
            &nbsp;·&nbsp;
            <a href="${siteUrl}/profile" style="color:#737373;">Manage preferences</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function amberButton(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:#f59e0b;color:#000000;font-size:14px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:12px;">${label}</a>`;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function outlineButton(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;margin-top:12px;background:transparent;color:#f59e0b;font-size:13px;font-weight:700;text-decoration:none;padding:8px 20px;border-radius:10px;border:1px solid #f59e0b;">${label}</a>`;
}

// ---------------------------------------------------------------------------
// PvP Turn Notification
// ---------------------------------------------------------------------------

interface PvpTurnData {
  displayName: string;
  opponentName: string;
  matchId: string;
  matchType: "match" | "group";
  poolName: string;
  siteUrl: string;
  userId?: string;
}

export function pvpTurnEmail(data: PvpTurnData): { subject: string; html: string } {
  const { displayName, opponentName, matchId, matchType, poolName, siteUrl, userId } = data;

  const subject = `🏀 It's your turn against ${opponentName}`;

  const body = `
    <tr><td style="background:#171717;border:1px solid #262626;border-radius:16px;padding:24px;">
      <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#f59e0b;">
        Your Move
      </p>
      <p style="margin:0 0 8px;font-size:18px;font-weight:800;color:#ffffff;">
        ${opponentName} made their bid
      </p>
      <p style="margin:0 0 4px;font-size:14px;color:#a3a3a3;">
        ${poolName} draft
      </p>
      <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;">
        A player is on the board — lock in your bid before they grab the next one.
      </p>
      ${amberButton(`${siteUrl}/${matchType}/${matchId}`, "Make your bid")}
    </td></tr>`;

  return { subject, html: emailWrap(displayName, siteUrl, body, userId) };
}

// ---------------------------------------------------------------------------
// Weekly Challenge Leaderboard Alert
// ---------------------------------------------------------------------------

interface ChallengeAlertData {
  displayName: string;
  challengeName: string;
  previousRank: number;
  currentRank: number | null; // null = fell off
  siteUrl: string;
  userId?: string;
}

export function challengeLeaderboardEmail(data: ChallengeAlertData): { subject: string; html: string } {
  const { displayName, challengeName, previousRank, currentRank, siteUrl, userId } = data;

  const dropped = currentRank === null;
  const subject = dropped
    ? `📉 You fell off the weekly leaderboard`
    : `📉 You dropped to ${ordinal(currentRank)} in the weekly challenge`;

  const message = dropped
    ? `You were ${ordinal(previousRank)} but got bumped off the leaderboard. Time to reclaim your spot.`
    : `Someone just passed you — you went from ${ordinal(previousRank)} to ${ordinal(currentRank)}.`;

  const body = `
    <tr><td style="background:#171717;border:1px solid #262626;border-radius:16px;padding:24px;">
      <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#f59e0b;">
        Weekly Challenge
      </p>
      <p style="margin:0 0 8px;font-size:18px;font-weight:800;color:#ffffff;">
        ${challengeName}
      </p>
      <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;line-height:1.5;">
        ${message}
      </p>
      ${amberButton(`${siteUrl}/#weekly`, "Play again")}
    </td></tr>`;

  return { subject, html: emailWrap(displayName, siteUrl, body, userId) };
}

// ---------------------------------------------------------------------------
// CPU Leaderboard Drop Alert
// ---------------------------------------------------------------------------

interface LeaderboardAlertData {
  displayName: string;
  previousRank: number;
  currentRank: number | null; // null = fell off
  siteUrl: string;
  userId?: string;
}

export function cpuLeaderboardEmail(data: LeaderboardAlertData): { subject: string; html: string } {
  const { displayName, previousRank, currentRank, siteUrl, userId } = data;

  const dropped = currentRank === null;
  const subject = dropped
    ? `📉 You fell off the CPU leaderboard`
    : `📉 You dropped to ${ordinal(currentRank)} on the leaderboard`;

  const message = dropped
    ? `You were ${ordinal(previousRank)} on the all-time leaderboard but got bumped off. Get back in there.`
    : `Someone passed you — you went from ${ordinal(previousRank)} to ${ordinal(currentRank)} on the all-time leaderboard.`;

  const body = `
    <tr><td style="background:#171717;border:1px solid #262626;border-radius:16px;padding:24px;">
      <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#f59e0b;">
        Leaderboard
      </p>
      <p style="margin:0 0 8px;font-size:18px;font-weight:800;color:#ffffff;">
        Your ranking changed
      </p>
      <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;line-height:1.5;">
        ${message}
      </p>
      ${amberButton(`${siteUrl}/play/cpu`, "Play now")}
    </td></tr>`;

  return { subject, html: emailWrap(displayName, siteUrl, body, userId) };
}

// --- Streak reminder email ---

interface StreakReminderData {
  displayName: string;
  streak: number;
  siteUrl: string;
  userId?: string;
}

export function streakReminderEmail(data: StreakReminderData): { subject: string; html: string } {
  const { displayName, streak, siteUrl, userId } = data;

  const subject = `🔥 Your ${streak}-day streak ends tonight`;

  const body = `
    <tr><td style="padding-bottom:20px;text-align:center;">
      <p style="margin:0;font-size:48px;">🔥</p>
      <p style="margin:12px 0 0;font-size:22px;font-weight:800;color:#f59e0b;">
        ${streak}-day streak
      </p>
      <p style="margin:8px 0 0;font-size:14px;color:#a3a3a3;line-height:1.5;">
        Don't let it die! Play one quick game before midnight to keep your streak alive.
      </p>
    </td></tr>
    <tr><td style="text-align:center;padding-bottom:20px;">
      ${amberButton(`${siteUrl}/play/cpu`, "Play now — keep the streak 🔥")}
    </td></tr>`;

  return { subject, html: emailWrap(displayName, siteUrl, body, userId) };
}
