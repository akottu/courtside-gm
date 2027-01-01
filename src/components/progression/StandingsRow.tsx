import Link from "next/link";
import type { ReactNode } from "react";
import Avatar from "@/components/ui/Avatar";
import GmLabel from "@/components/ui/GmLabel";
import GmTitle from "@/components/ui/GmTitle";
import RowHeader from "@/components/ui/RowHeader";
import { BOARD_ROW } from "./StandingsBoard";

/**
 * One GM's place on a standings board: the place, their picture and name (a link to their profile), the viewer's own row highlighted,
 * their nickname, then the board's own columns (`children`, each `w-14`, lined up under
 * StandingsBoard's headers). `onOpen`: the whole row opens something (the game it ranked), except the name's link.
 */
export default function StandingsRow({
  rank,
  userId,
  name,
  avatar,
  nickname,
  isMe,
  onOpen,
  children,
}: {
  rank: number;
  /** Their account, for the profile link; null for a guest (no profile, so no link). */
  userId: string | null;
  name: string;
  avatar: string | null;
  nickname?: string | null;
  isMe: boolean;
  onOpen?: () => void;
  children: ReactNode;
}) {
  return (
    <li
      onClick={
        onOpen &&
        ((ev) => {
          if ((ev.target as HTMLElement).closest("a")) return;
          onOpen();
        })
      }
      className={`relative flex ${BOARD_ROW} items-center gap-3 overflow-hidden rounded-xl border px-3 transition ${
        isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      } ${onOpen ? "cursor-pointer hover:border-brand-500/40" : ""}`}
    >
      <RowHeader style={avatar} />
      <span className="relative w-5 shrink-0 text-center font-num text-xs font-bold text-neutral-500">{rank}</span>
      <Avatar name={name} url={avatar} size={26} className="relative" />
      {userId ? (
        <Link
          href={`/profile/${userId}`}
          className="relative flex min-w-0 flex-1 cursor-pointer flex-col text-left underline-offset-2 transition hover:underline"
        >
          <GmLabel name={name} style={avatar} className="text-sm font-semibold text-white" />
          {nickname && <GmTitle title={nickname} />}
        </Link>
      ) : (
        <span className="relative flex min-w-0 flex-1 flex-col text-left">
          <GmLabel name={name} style={avatar} className="text-sm font-semibold text-white" />
        </span>
      )}
      {children}
    </li>
  );
}
