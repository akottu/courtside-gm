"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FINISH_FIRST_EVENT, resignGame, useActiveGame } from "@/hooks/activeGame";
import FinishGameFirst from "./FinishGameFirst";
import ResignFlag from "./ResignFlag";
import { CPU_GAME_PATHS } from "./gamePaths";

/**
 * The unfinished game against the CPU (saved at every step, src/data/activeGame):
 * - on its own page, a white flag to resign it (not a solo run's);
 * - on any other game's page, or when a match online, with a friend or in a
 *   group is about to start, "Finish your game first": resume it or resign it.
 * Daily puzzles, Franchise and matches already under way aren't held up.
 */
export default function ActiveGameGate() {
  const pathname = usePathname();
  const router = useRouter();
  const game = useActiveGame();
  // A match start was held up (src/hooks/matchClient, groupClient): say why, wherever we are.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    const ask = () => setAsked(true);
    window.addEventListener(FINISH_FIRST_EVENT, ask);
    return () => window.removeEventListener(FINISH_FIRST_EVENT, ask);
  }, []);

  if (!game) return null;
  const resign = async () => {
    const id = await resignGame(game);
    setAsked(false);
    if (pathname === game.path) router.replace(id ? `/game/${id}` : "/");
  };

  if (pathname === game.path) {
    if (game.solo) return null;
    return (
      <ResignFlag what="It counts as a loss on your rating against this CPU, and it pays no coins." onResign={resign} />
    );
  }
  const onGamePage = CPU_GAME_PATHS.has(pathname);
  if (!onGamePage && !asked) return null;
  return (
    <FinishGameFirst
      game={game}
      onResume={() => {
        setAsked(false);
        router.push(game.href);
      }}
      onResign={resign}
      onClose={() => {
        setAsked(false);
        if (onGamePage) router.push("/");
      }}
      closeLabel={onGamePage ? "Back home" : "Not now"}
    />
  );
}
