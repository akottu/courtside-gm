# src/hooks/: React state

Hooks and contexts: who's signed in, the current game, achievements, presence, and loading data for the UI.

**May import:** `data/`, `domain/`, `content/`, other hooks.
**Never:** `components/`, `app/`, `server/`. A hook returns state; it doesn't render UI. ESLint enforces this.

## Rules

- **Files start with `"use client"`.** Hook files are named `use<Name>.ts`; contexts `<Name>Context.tsx`.
- **Load through `data/`.** Several hooks still query Supabase themselves (see docs/standards/violations.md); new hooks call a `data/` function.
- **Clean up:** effects that fetch use a cancelled flag or `AbortController`; subscriptions unsubscribe.
- **Expose state, not markup.** If a context needs UI (toasts, banners), the context exposes the state and a component in `components/` renders it (see `AchievementsContext` → `components/progression/AchievementToasts`).

## Example (illustrative; `fetchCoins` stands for a `data/` function)

```ts
export function useCoinBalance() {
  const { user } = useAuth();
  const [coins, setCoins] = useState<number | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchCoins(supabase, user.id).then((n) => !cancelled && setCoins(n));
    return () => { cancelled = true; };
  }, [user]);
  return coins;
}
```

## Files

**Contexts (app-wide state)**

| File | Holds |
|---|---|
| `AuthContext.tsx` | `AuthProvider` / `useAuth`: who's signed in, their profile, sign-in and sign-out, the GM-name rules and the taken-name prompt |
| `GameContext.tsx` | `GameProvider` / `useGame`: the Standard game in play (pool, draft, series, and what it was: a daily, a weekly challenge, a beat-my-lineup) |
| `AchievementsContext.tsx` | `AchievementsProvider` / `useAchievements`: checking achievements after a game and what to toast; `useMyStyle`, the signed-in GM's look |
| `OwnedPools.tsx` | The pools a random pick on this page may come from (`useOwnedPools`) |
| `sitePresence.tsx` | How many signed-in GMs have the site open (one Realtime presence channel; `useOnlineCount`) |

**Plumbing shared by many hooks**

| File | Holds |
|---|---|
| `useAsync.ts` | Loading for a screen: loading, done or failed, a stale answer dropped, `reload()` |
| `useCachedState.ts` | State shown at once from the server's page or this browser's last copy, then refreshed |
| `useDebouncedValue.ts` | A value once it has stopped changing (search boxes) |
| `useMounted.ts` | False until the browser has taken over the server's HTML (for clock-dependent text) |
| `useOnReturn.ts` | Calling back when the page comes back into view after a while away |
| `pollWhileVisible.ts` | Refreshing on a timer only while the page is on screen, and at once on return |
| `useScrollIntoView.ts` | Bringing the draft's result back into view on phones |
| `useTabTitle.ts` | The tab's title while a page is open |
| `useCopyToClipboard.ts` | Copying text, and the text to show when the browser refuses |
| `takeGoParam.ts` | Whether the page was opened with `?go=1` ("start now"), removing the flag |

**A game in progress**

| File | Holds |
|---|---|
| `useModeDraft.ts` | A CPU draft in an alternative mode on the shared engine: bids, passes, reveals, transfers, sounds (pairs with `<DraftBoard>`) |
| `useBiddingWar.ts` | Bidding War's open auction on top of `useModeDraft` |
| `activeGame.ts` | Saving the page's unfinished game at every step so a reload resumes it, and refusing to start another |
| `gameOrigin.ts` | Where a game was started from, and `rerunUrl` for "Run it back" |
| `soloRuns.ts` | The solo run pages' kept run and best (Gauntlet, Cinderella, Survivor), through `data/soloRuns.ts` |
| `recapLock.ts` | Holding the results screen's way out while the game is saved and paid |
| `useSeriesRecap.ts` | The results screen's recap: the template one at once, the AI one on request |
| `useChallengeLink.ts` | Making a "Beat my lineup" link and sharing or copying it |
| `matchClient.ts` | Head-to-head: a match kept current (Realtime with a slow poll), the player's matches, sending a move |
| `groupClient.ts` | Group games: a group kept current, the player's groups, a guest's session, sending a move |
| `usePresence.ts` | Who has a match open right now ("Sam is here") |
| `useChat.ts` | A match's or group's chat: messages, sending, a profanity filter for public lobbies |

**Puzzles and challenges**

| File | Holds |
|---|---|
| `useBeatTheNumber.ts`, `useHigherLower.ts`, `useRescueJob.ts` | One try at Power Golf, Higher or Lower or Rescue Job: its moves, the result, sending it, remembering today's |
| `useDailyRating.ts`, `usePuzzleRating.ts` | Sending a puzzle's try to be rated, once; Perfect Team's attempts and next puzzle |
| `usePuzzleDayBoard.ts` | Today's puzzle opened (the database times the try) and the day's board |
| `usePuzzleDays.ts` | Which of today's puzzles the player has finished, on any device |
| `usePuzzleTimer.ts` | The seconds a daily puzzle has taken |
| `useLineupChallenge.ts`, `useSubmitChallengeAttempt.ts`, `useGuestName.ts` | A "Beat my lineup" challenge and its board, sending an attempt, and a guest's name |

**The player, their coins and unlocks**

| File | Holds |
|---|---|
| `useCoins.ts` | The coin balance, one shared copy for every caller |
| `useWins.ts`, `useStreak.ts` | The player's CPU wins (for pool unlocks) and daily streak |
| `usePoolAccess.ts`, `usePoolShop.ts`, `usePoolUnlockSync.ts` | Whether the player can play a pool, the pool shop and buying, and the once-a-session unlock re-check on the server |
| `useModeStatuses.ts`, `useShopNudge.ts` | The player's open and locked modes, and what they could open with their coins now |
| `useMissions.ts`, `useMissionContext.ts` | The player's missions, and what a mission's tap needs to know |
| `useMyGames.ts`, `useSavedGame.ts` | The player's saved games and title; one saved game for `/game/<id>` |
| `usePublicProfile.ts`, `useGmStyle.ts`, `useProfileSearch.ts` | Another GM's profile, their look, and searching players |
| `useFriends.ts`, `usePendingChallenges.ts`, `useNotifications.ts` | Friends and requests, challenges waiting for an answer, the notification bell |
| `useEmailNotifications.ts`, `useEffectsLevel.ts`, `useCpuLevelChoice.ts` | The daily-email setting, the effects setting, the CPU level last picked |
| `useTheme.ts` | Light or dark: the choice, what shows, the preview, and putting it on `<html data-theme>` (following the device's setting on System) |
| `useFirstVisit.ts` | A new visitor going straight into a first draft |

**Boards, modes and the home page**

| File | Holds |
|---|---|
| `useModeStandings.ts`, `useModeLeaders.ts`, `useModePlaces.ts`, `useModeRatings.ts`, `useCpuRatings.ts` | Each mode's standings and the player's place, each mode's leader, a player's ratings by mode, the CPU levels' ratings |
| `useModeOfTheWeek.ts` | The Daily Mode's home card and a run of it |
| `useWeeklyFeatures.ts` | Last week's features, loaded once a week |
| `useFranchiseTable.ts`, `useFranchiseMonth.ts`, `useFranchiseHistory.ts` | The Franchise's power rankings, a finished month, a GM's Franchise history |
| `useOnline.ts`, `usePlayOnline.ts`, `useFriendGame.ts` | Open games and lobbies, starting an online game, setting up a game with friends |
| `usePoolData.ts`, `usePlayerHonours.ts` | Whether the pool data is here (loading it if not), a player's honours filled in from it |
| `useAdminActivity.ts`, `useAdminAnalytics.ts` | The admin reports |
| `useIsAdmin.ts` | Whether the signed-in player is an admin, as the server says (for pages that show admins something extra; routes still check) |
