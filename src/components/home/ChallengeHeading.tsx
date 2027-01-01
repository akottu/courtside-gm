import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import { TONES, type ChallengeTone } from "@/components/home/challengeTones";
import Eyebrow from "@/components/kit/Eyebrow";

/** The label ("Daily draft", with the event's icon) with the countdown at its end, by the info button; then the title. */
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
  /** The countdown at the label's end ("8h left"), or "Final" once it's over. */
  clock: { final?: boolean; text: string | null };
}) {
  const color = TONES[tone].label;
  return (
    <div className="min-w-0 pr-7 md:self-start">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow as="h2" id={id} className={`min-w-0 ${color}`}>
          <Icon name={icon} className="mr-1 text-sm" /> {label}
          {note && <span className="opacity-60"> &middot; {note}</span>}
        </Eyebrow>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-400">
          <Icon name={clock.final ? "flag" : "schedule"} />{" "}
          <span className="font-num">{clock.final ? "Final" : clock.text}</span>
        </span>
      </div>
      <p className="mt-1.5 flex min-w-0 items-center gap-2.5 font-cardtitle text-[22px] text-white">{title}</p>
    </div>
  );
}
