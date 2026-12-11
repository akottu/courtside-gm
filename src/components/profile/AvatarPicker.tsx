"use client";

import { postAsUser } from "@/data/getAccessToken";
import Icon from "@/components/ui/Icon";
import { useMemo, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { useAchievements } from "@/hooks/AchievementsContext";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import {
  buildStyle,
  nameStyle,
  NAME_COLORS,
  NO_AVATAR,
  RINGS,
  type ProfileStyle,
} from "@/domain/progression/cosmetics";
import { JERSEY_MIN_RATING } from "@/domain/players/jerseyCatalog";
import { emptyJerseyHooks } from "@/domain/progression/lockerSlots";
import { AVATAR_JERSEYS, jerseyAvatarPlayer, jerseyAvatarValue, jerseyKey } from "@/domain/players/jerseyAvatar";
import { COINS } from "@/domain/progression/coins";
import { supabase } from "@/data/supabase";
import { jerseyNumber } from "@/domain/types";
import PremiumTierShop from "./PremiumTierShop";
import CourtShop from "./CourtShop";
import HeaderShop from "./HeaderShop";
import LockerSlots from "./LockerSlots";
import { bestTier } from "@/domain/progression/cosmeticTiers";

type Tab = "picture" | "color" | "ring" | "court" | "header" | "title";

/** The locker: jerseys, name colors, rings and titles earned through achievements, and premium rings,
 *  name colors, courts and headers bought outright. */
interface AvatarPickerProps {
  /** Render the editor expanded with no "Done" button (e.g. its own tab). */
  alwaysOpen?: boolean;
}

export default function AvatarPicker({ alwaysOpen = false }: AvatarPickerProps = {}) {
  const { user, displayName, providerAvatarUrl } = useAuth();
  const { unlocked, rewards, style, equip } = useAchievements();
  const { coins, purchasedCosmetics, refresh: refreshCoins } = useCoins();
  const [open, setOpen] = useState(alwaysOpen);
  const [buying, setBuying] = useState(false);
  const [tab, setTab] = useState<Tab>("picture");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Which achievement unlocks each reward — stores both name and description.
  const unlockerOf = useMemo(() => {
    const m = new Map<string, { name: string; description: string }>();
    for (const a of ACHIEVEMENTS)
      if (a.reward)
        m.set(`${a.reward.kind}:${a.reward.kind === "jersey" ? a.reward.playerId : a.reward.id}`, {
          name: a.name,
          description: a.description,
        });
    return m;
  }, []);

  /** Tooltip text for a cosmetic item — different for locked vs unlocked. */
  function tipFor(key: string, isOwned: boolean): string {
    const info = unlockerOf.get(key);
    if (!info) return "";
    return isOwned ? `✓ ${info.name}` : info.description;
  }

  const jerseys = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? AVATAR_JERSEYS.filter(
          ({ player: p }) => p.name.toLowerCase().includes(q) || p.teams[0]?.toLowerCase().includes(q),
        )
      : AVATAR_JERSEYS;
    // Earned first, then the rest.
    return [...list].sort(
      (a, b) => Number(rewards.jerseys.has(b.player.id)) - Number(rewards.jerseys.has(a.player.id)),
    );
  }, [query, rewards.jerseys]);

  if (!user) return null;
  const current = jerseyAvatarPlayer(style.avatar);
  const currentKey = jerseyKey(style.avatar);

  /** Whether a cosmetic has been purchased (or is free). */
  const isPurchased = (cosmeticId: string) => purchasedCosmetics.includes(cosmeticId);

  /** Buy a cosmetic with coins, then equip it. */
  async function buyAndWear(cosmeticId: string, patch: Partial<ProfileStyle>) {
    if (!supabase || buying) return;
    setBuying(true);
    setError(null);
    const res = await postAsUser("/api/purchase", { kind: "cosmetic", id: cosmeticId });
    if (!res.ok) {
      setError(res.error);
      setBuying(false);
      return;
    }
    refreshCoins();
    setSaving(true);
    setError(await equip(patch));
    setSaving(false);
    setBuying(false);
  }

  async function wear(patch: Partial<ProfileStyle>) {
    setSaving(true);
    setError(await equip(patch));
    setSaving(false);
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs font-semibold text-brand-400 hover:text-brand-300">
        Customize your look
      </button>
    );
  }

  const tile = (selected: boolean, locked = false) =>
    `flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
      selected
        ? "border-brand-500 bg-brand-500/10"
        : locked
          ? "border-neutral-900 bg-neutral-950 opacity-40"
          : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"
    }`;
  const preview = (patch: Partial<ProfileStyle>) => buildStyle({ ...style, ...patch });
  const titles = ACHIEVEMENTS.filter((a) => unlocked?.has(a.id));

  return (
    <section className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={displayName} url={buildStyle(style)} size={44} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold" style={nameStyle(style.color, style.colorTier)}>
              {displayName}
            </p>
          </div>
        </div>
        {!alwaysOpen && (
          <button
            onClick={() => setOpen(false)}
            className="text-xs font-semibold text-neutral-500 hover:text-neutral-300"
          >
            Done
          </button>
        )}
      </div>

      <LockerSlots
        displayName={displayName}
        style={style}
        owned={purchasedCosmetics}
        coins={coins}
        busy={saving || buying}
        onPick={(slot) => setTab(slot === "jersey" ? "picture" : slot)}
        onBuy={(item, patch) => void buyAndWear(item, patch)}
        onWear={(patch) => void wear(patch)}
      />

      <div className="mt-3 flex flex-wrap gap-1 text-xs font-semibold">
        {(
          [
            ["picture", "Jersey"],
            ["color", "Name"],
            ["ring", "Ring"],
            ["court", "Court"],
            ["header", "Header"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-2.5 py-1.5 ${tab === t ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {unlocked === null && <p className="mt-3 text-xs text-neutral-600">Checking your games&hellip;</p>}

      {tab === "picture" && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {providerAvatarUrl && (
              <button
                className={`${tile(style.avatar === providerAvatarUrl)} flex-row px-3`}
                disabled={saving}
                onClick={() => void wear({ avatar: providerAvatarUrl })}
              >
                <Avatar name={displayName} url={providerAvatarUrl} size={24} />
                <span className="text-xs text-neutral-300">My photo</span>
              </button>
            )}
            <button
              className={`${tile(style.avatar === NO_AVATAR)} flex-row px-3`}
              disabled={saving}
              onClick={() => void wear({ avatar: NO_AVATAR })}
            >
              <Avatar name={displayName} url={NO_AVATAR} size={24} />
              <span className="text-xs text-neutral-300">Initials</span>
            </button>
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search players or teams"
            aria-label="Search players or teams"
            className="mt-3 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[16px] text-white placeholder:text-neutral-600 focus:border-brand-500 focus:outline-none"
          />
          <p className="mt-2 text-2xs text-neutral-600">
            Every team and number a player wore in a version rated {JERSEY_MIN_RATING}+. Win a series with him to earn
            his jerseys.
          </p>
          <div className="mt-2 grid max-h-80 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
            {jerseys.map(({ key, player: p }) => {
              const achievementEarned = rewards.jerseys.has(p.id) || current?.id === p.id;
              const item = `jersey:${key}`;
              const purchased = isPurchased(item);
              const owned = achievementEarned && purchased;
              const canBuy = achievementEarned && !purchased && coins >= COINS.JERSEY_COST;
              const tip =
                tipFor(`jersey:${p.id}`, owned) ||
                (owned ? "" : !achievementEarned ? `Win a series with ${p.name}` : `🪙 ${COINS.JERSEY_COST} to unlock`);
              return (
                <button
                  key={key}
                  title={tip}
                  className={tile(currentKey === key, !achievementEarned)}
                  disabled={saving || buying || (!owned && !canBuy)}
                  onClick={() => {
                    const avatar = jerseyAvatarValue(p);
                    if (owned) void wear({ avatar, avatarTier: bestTier("jersey", key, purchasedCosmetics) });
                    else if (canBuy) void buyAndWear(item, { avatar, avatarTier: undefined });
                  }}
                >
                  <PlayerSilhouette teams={p.teams} number={jerseyNumber(p)} name={p.name} className="h-12 w-12" />
                  <span className="w-full truncate text-center text-3xs text-neutral-400">
                    {!achievementEarned ? (
                      <>
                        <Icon name="lock" />{" "}
                      </>
                    ) : !purchased ? (
                      <>
                        <Icon name="toll" />{" "}
                      </>
                    ) : (
                      ""
                    )}
                    {p.name.split(" ").slice(-1)[0]}
                  </span>
                  <span className="-mt-1 w-full truncate text-center text-4xs text-neutral-600">{p.teams[0]}</span>
                </button>
              );
            })}
            {/* Blank hooks top up the last row, so the grid stays even (not while searching). */}
            {!query.trim() &&
              Array.from({ length: emptyJerseyHooks(jerseys.length) }, (_, i) => (
                <div key={`hook-${i}`} aria-hidden className="rounded-xl border border-dashed border-neutral-900" />
              ))}
          </div>
        </>
      )}

      {tab === "color" && (
        <PremiumTierShop
          type="color"
          displayName={displayName}
          style={style}
          owned={purchasedCosmetics}
          coins={coins}
          busy={saving || buying}
          onBuy={(item, patch) => void buyAndWear(item, patch)}
          onWear={(patch) => void wear(patch)}
        />
      )}
      {tab === "color" && (
        <div className="mt-3 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
          <button
            className={`${tile(!style.color)} items-start px-3 py-2`}
            disabled={saving}
            onClick={() => void wear({ color: undefined, colorTier: undefined })}
          >
            <span className="text-sm font-bold text-white">{displayName}</span>
            <span className="text-3xs text-neutral-500">Plain white</span>
          </button>
          {Object.entries(NAME_COLORS).map(([id, c]) => {
            const achievementEarned = rewards.colors.has(id);
            const purchased = isPurchased(`color:${id}`);
            const owned = achievementEarned && purchased;
            const canBuy = achievementEarned && !purchased && coins >= c.cost;
            const tip = tipFor(`color:${id}`, owned);
            return (
              <button
                key={id}
                title={tip}
                className={`${tile(style.color === id, !achievementEarned)} items-start px-3 py-2`}
                disabled={saving || buying || (!owned && !canBuy)}
                onClick={() => {
                  if (owned) void wear({ color: id, colorTier: bestTier("color", id, purchasedCosmetics) });
                  else if (canBuy) void buyAndWear(`color:${id}`, { color: id, colorTier: undefined });
                }}
              >
                <span className="max-w-full truncate text-sm font-bold" style={nameStyle(id)}>
                  {displayName}
                </span>
                <span className="text-3xs text-neutral-500">
                  {!achievementEarned ? (
                    <>
                      <Icon name="lock" />{" "}
                    </>
                  ) : !purchased ? (
                    <>
                      <Icon name="toll" /> {c.cost}{" "}
                    </>
                  ) : (
                    ""
                  )}
                  {c.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === "ring" && (
        <PremiumTierShop
          type="ring"
          displayName={displayName}
          style={style}
          owned={purchasedCosmetics}
          coins={coins}
          busy={saving || buying}
          onBuy={(item, patch) => void buyAndWear(item, patch)}
          onWear={(patch) => void wear(patch)}
        />
      )}
      {tab === "ring" && (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          <button
            className={tile(!style.ring)}
            disabled={saving}
            onClick={() => void wear({ ring: undefined, ringTier: undefined })}
          >
            <Avatar name={displayName} url={preview({ ring: undefined })} size={44} />
            <span className="text-3xs text-neutral-500">No ring</span>
          </button>
          {Object.entries(RINGS).map(([id, r]) => {
            const achievementEarned = rewards.rings.has(id);
            const purchased = isPurchased(`ring:${id}`);
            const owned = achievementEarned && purchased;
            const canBuy = achievementEarned && !purchased && coins >= r.cost;
            const tip = tipFor(`ring:${id}`, owned);
            return (
              <button
                key={id}
                title={tip}
                className={tile(style.ring === id, !achievementEarned)}
                disabled={saving || buying || (!owned && !canBuy)}
                onClick={() => {
                  if (owned) void wear({ ring: id, ringTier: bestTier("ring", id, purchasedCosmetics) });
                  else if (canBuy) void buyAndWear(`ring:${id}`, { ring: id, ringTier: undefined });
                }}
              >
                <Avatar name={displayName} url={preview({ ring: id })} size={44} />
                <span className="text-3xs text-neutral-500">
                  {!achievementEarned ? (
                    <>
                      <Icon name="lock" />{" "}
                    </>
                  ) : !purchased ? (
                    <>
                      <Icon name="toll" /> {r.cost}{" "}
                    </>
                  ) : (
                    ""
                  )}
                  {r.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === "court" && (
        <CourtShop
          earned={unlocked}
          displayName={displayName}
          style={style}
          owned={purchasedCosmetics}
          coins={coins}
          busy={saving || buying}
          onBuy={(item, patch) => void buyAndWear(item, patch)}
          onWear={(patch) => void wear(patch)}
        />
      )}
      {tab === "header" && (
        <HeaderShop
          displayName={displayName}
          style={style}
          owned={purchasedCosmetics}
          coins={coins}
          busy={saving || buying}
          onBuy={(item, patch) => void buyAndWear(item, patch)}
          onWear={(patch) => void wear(patch)}
        />
      )}

      {tab === "title" && (
        <div className="mt-3 flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
          <p className="text-2xs text-neutral-600">
            Any achievement you&rsquo;ve unlocked can be worn as a title under your name.
          </p>
          <button
            className={`${tile(!style.title)} items-start px-3 py-2`}
            disabled={saving}
            onClick={() => void wear({ title: undefined })}
          >
            <span className="text-xs text-neutral-300">No title</span>
          </button>
          {titles.length === 0 && (
            <p className="py-3 text-center text-xs text-neutral-600">Unlock an achievement to earn your first title.</p>
          )}
          {titles.map((a) => (
            <button
              key={a.id}
              className={`${tile(style.title === a.id)} items-start px-3 py-2 text-left`}
              disabled={saving}
              onClick={() => void wear({ title: a.id })}
            >
              <span className="text-xs font-bold uppercase tracking-wide text-neutral-200">{a.name}</span>
              <span className="text-3xs text-neutral-500">{a.description}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
