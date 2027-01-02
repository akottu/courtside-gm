import type { ReactNode } from "react";
import Link from "next/link";
import Eyebrow from "@/components/kit/Eyebrow";
import Title from "@/components/kit/Title";
import Icon, { type IconName } from "@/components/ui/Icon";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import { GROUP_MODE_COLOR } from "@/domain/modes/modes";

/** A group mode's page header: who plays it, its icon and name, and a line on what it's about. */
export function GroupModeHeader({
  eyebrow,
  icon,
  name,
  children,
}: {
  eyebrow: ReactNode;
  icon: IconName;
  name: string;
  children: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2">
      <Eyebrow size="xs" style={{ color: GROUP_MODE_COLOR }}>
        {eyebrow}
      </Eyebrow>
      <Title className="flex items-center gap-2 text-white">
        <Icon name={icon} style={{ color: GROUP_MODE_COLOR }} /> {name}
      </Title>
      <p className="text-[15px] leading-relaxed text-neutral-300">{children}</p>
    </header>
  );
}

/** How a group mode is played, step by step, numbered in the group colour. */
export function GroupModeSteps({ steps }: { steps: readonly { title: string; text: string }[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map(({ title, text }, i) => (
        <li key={title} className="flex gap-3 rounded-2xl border border-neutral-800 bg-surface p-4">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black text-neutral-950"
            style={{ background: GROUP_MODE_COLOR }}
          >
            {i + 1}
          </span>
          <div>
            <p className="font-bold text-white">{title}</p>
            <p className="text-sm text-neutral-400">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One way to play it: a line saying how, and the button that starts it. */
export function GroupModeWay({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-neutral-300">{children}</p>
      {action}
    </div>
  );
}

/** Set up a game of this mode with friends (the New game screen, Friends and the mode picked). */
export function FriendSetupLink({ mode }: { mode: string }) {
  return (
    <Link
      href={`${FRIEND_HREF}&mode=${mode}`}
      className="font-button inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] border border-neutral-700 px-5 text-[15px] font-extrabold text-neutral-100 transition hover:bg-white/5"
    >
      Set up with friends
    </Link>
  );
}
