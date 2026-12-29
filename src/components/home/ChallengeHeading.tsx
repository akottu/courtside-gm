import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import { TONES, type ChallengeTone } from "@/components/home/challengeTones";

/** The label ("Daily draft", with the event's icon), the title, and the countdown on the title's line. */
export default function ChallengeHeading({
  tone,
  id,
  icon,
  label,
  note,
  title,
  clock,
}: {
  tone: ChallengeTone;
  id: string;
  icon: IconName;
  label: string;
  /** After the label, dimmer: "yesterday", "last week". */
  note?: string | null;
  title: ReactNode;
  /** The countdown on the title's line ("8h left"), or "Final" once it's over. */
  clock: { final?: boolean; text: string | null };
}) {
  const color = TONES[tone].label;
  return (
    <div className="min-w-0 pr-7 md:self-start">
      <h2 id={id} className={`font-label text-xs uppercase tracking-[0.14em] ${color}`}>
        <Icon name={icon} className="mr-1 text-sm" /> {label}
        {note && <span className="opacity-60"> &middot; {note}</span>}
      </h2>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2.5 font-cardtitle text-[22px] text-white">{title}</p>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <Icon name={clock.final ? "flag" : "schedule"} />{" "}
          <span className="font-rating">{clock.final ? "Final" : clock.text}</span>
        </span>
      </div>
    </div>
  );
}
