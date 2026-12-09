import { COINS } from "@/domain/progression/coins";

/** Shown under a game's coins when the daily coin limit took some or all of them. */
export default function DailyCapNote() {
  return (
    <p className="text-2xs text-amber-300/80">
      Daily coin limit reached ({COINS.DAILY_CAP.toLocaleString("en-US")} a day) · resets at midnight ET
    </p>
  );
}
