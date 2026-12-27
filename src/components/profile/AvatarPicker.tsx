"use client";

import { postAsUser } from "@/data/getAccessToken";
import Icon from "@/components/ui/Icon";
import { Fragment, useMemo, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { ACHIEVEMENTS } from "@/domain/progression/achievements";
import { useAchievements } from "@/hooks/AchievementsContext";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import { buildStyle, NAME_COLORS, RINGS, type ProfileStyle } from "@/domain/progression/cosmetics";
import { JERSEY_MIN_RATING } from "@/domain/players/jerseyCatalog";
import {
  CATEGORY_LABELS,
  emptyHooks,
  itemCategory,
  jerseyGroup,
  lockerItems,
  SLOT_CATEGORIES,
  slotTierPatch,
  tierOnePrice,
  wornItems,
  type JerseyGroup,
  type LockerCategory,
  unlockHint,
} from "@/domain/progression/lockerSlots";
import { isKitKey, KITS, pinnyAvatar } from "@/domain/progression/practiceKits";
import PracticePinny from "@/components/ui/PracticePinny";
import { SLOT_LABELS, TIER_NAMES, type Slot } from "@/domain/progression/cosmeticTiers";
import { AVATAR_JERSEYS, jerseyAvatarPlayer, jerseyAvatarValue, jerseyKey } from "@/domain/players/jerseyAvatar";
import { COINS } from "@/domain/progression/coins";
import { supabase } from "@/data/supabase";
import { jerseyNumber } from "@/domain/types";
import TileOverlay from "./TileOverlay";
import CourtShop from "./CourtShop";
import HeaderShop from "./HeaderShop";
import KitShop from "./KitShop";
import { kitToWear } from "@/domain/progression/teamKits";
import LockerShowcase from "./LockerShowcase";
import LockerUpgrades, { type TierPeek } from "./LockerUpgrades";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import { kitSeason } from "@/domain/players/jerseyEras";
import NameText from "@/components/ui/NameText";

type Tab = Slot | "title";

/** Owned, earned but not bought, or not earned yet. */
type TileState = "owned" | "earned" | "locked";
const stateOf = (earned: boolean, bought: boolean): TileState => (!earned ? "locked" : bought ? "owned" : "earned");

/** Blank tiles that top up a grid's last row. */
function Hooks({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={`hook-${i}`} aria-hidden className="rounded-xl border border-dashed border-neutral-900" />
      ))}
    </>
  );
}

/** The locker: jerseys, name colors, rings and titles earned through achievements, and premium rings,
 *  name colors, courts and headers bought outright. */
interface AvatarPickerProps {
  /** Render the editor expanded with no "Done" button (e.g. its own tab). */
  alwaysOpen?: boolean;
}

export default function AvatarPicker({ alwaysOpen = false }: AvatarPickerProps = {}) {
  const { user, displayName } = useAuth();
  const { unlocked, rewards, style, equip } = useAchievements();
  const { coins, purchasedCosmetics, refresh: refreshCoins } = useCoins();
  const [open, setOpen] = useState(alwaysOpen);
  const [buying, setBuying] = useState(false);
  const [tab, setTabState] = useState<Tab>("jersey");
  const [category, setCategory] = useState<LockerCategory>("default");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The locked tile tapped to show how to earn it (one at a time).
  const [revealed, setRevealed] = useState<string | null>(null);
  const reveal = (id: string) => setRevealed((r) => (r === id ? null : id));
  // A tier being tried on in the showcase (LockerUpgrades), owned or not; nothing is saved.
  const [peek, setPeek] = useState<TierPeek | null>(null);

  // Which achievement unlocks each reward — stores both name and description.
  const unlockerOf = useMemo(() => {
    const m = new Map<string, { name: string; description: string }>();
    for (const a of ACHIEVEMENTS)
      for (const r of a.rewards ?? []) {
        const info = { name: a.name, description: a.description };
        if (r.kind === "jersey") m.set(`jersey:${r.playerId}`, info);
        else m.set(`${r.kind}:${r.id}`, info);
      }
    return m;
  }, []);

  /** How to earn a reward, short enough for its tile. */
  const hintFor = (key: string): string | undefined => {
    const info = unlockerOf.get(key);
    return info ? unlockHint(info.description) : undefined;
  };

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
  /** Open a slot's tab at the category of what's worn in it. */
  const setTab = (t: Tab) => {
    setTabState(t);
    if (t === "title") return;
    const worn = wornItems(style)[t];
    setCategory(worn ? itemCategory(t, worn.key) : "default");
  };
  const shown: ProfileStyle = peek ? { ...style, ...slotTierPatch(peek.slot, peek.tier) } : style;
  const current = jerseyAvatarPlayer(style.avatar);
  const currentKey = jerseyKey(style.avatar);
  const groupJerseys = jerseys.filter(({ key }) => jerseyGroup(key) === category);

  /** Whether a cosmetic has been purchased (or is free). */
  const isPurchased = (cosmeticId: string) => purchasedCosmetics.includes(cosmeticId);

  /** Buy a cosmetic with coins, then equip it. */
  async function buyAndWear(cosmeticId: string, patch: Partial<ProfileStyle>) {
    if (!supabase || buying) return;
    setBuying(true);
    setError(null);
    setPeek(null);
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
    setPeek(null);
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

  /**
   * A locker tile: owned is shown as it is; earned but not bought is dimmed; not earned yet is dimmed
   * under a big lock.
   */
  const tile = (selected: boolean, state: TileState = "owned") =>
    `relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
      selected ? "border-brand-500 bg-brand-500/10" : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"
    } ${state === "owned" ? "" : "[&>:not(.tile-lock)]:opacity-40"}`;
  const preview = (patch: Partial<ProfileStyle>) => buildStyle({ ...style, ...patch });
  // Each category's items as the locker shows them (Colors: the solids, then the gradients on rows of their own).
  const labelOf = (table: Record<string, { label: string }>, id: string) => table[id]?.label ?? id;
  // Name colors come two to a family (its solid, then its gradient), so the families run on together: two to a row.
  const colorGroups =
    tab !== "color"
      ? []
      : category === "colors"
        ? [lockerItems("color", category).flat()]
        : lockerItems("color", category);
  const ringGroups = tab === "ring" ? lockerItems("ring", category) : [];
  const titles = ACHIEVEMENTS.filter((a) => unlocked?.has(a.id));

  return (
    <section className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
      {!alwaysOpen && (
        <div className="mb-2 flex justify-end">
          <button
            onClick={() => setOpen(false)}
            className="text-xs font-semibold text-neutral-500 hover:text-neutral-300"
          >
            Done
          </button>
        </div>
      )}
      <div className="relative">
        <LockerShowcase displayName={displayName} style={shown} />
        {peek && (
          <button
            type="button"
            onClick={() => setPeek(null)}
            className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-neutral-950/85 px-2.5 py-1 text-2xs font-bold text-brand-300 ring-1 ring-brand-500/60"
          >
            Trying on {SLOT_LABELS[peek.slot]} {TIER_NAMES[peek.tier]} <Icon name="close" />
          </button>
        )}
      </div>

      <LockerUpgrades
        displayName={displayName}
        style={style}
        owned={purchasedCosmetics}
        coins={coins}
        busy={saving || buying}
        peek={peek}
        onPeek={setPeek}
        onPick={(slot) => setTab(slot)}
        onBuy={(item, patch) => void buyAndWear(item, patch)}
        onWear={(patch) => void wear(patch)}
      />

      <div className="mt-3 grid grid-cols-5 gap-1 text-xs font-semibold">
        {(
          [
            ["jersey", "Jersey"],
            ["color", "Name"],
            ["ring", "Ring"],
            ["header", "Banner"],
            ["court", "Court"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-1 py-1.5 text-center ${tab === t ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab !== "title" && (
        <div
          className="mt-2 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${SLOT_CATEGORIES[tab].length}, minmax(0, 1fr))` }}
          role="group"
          aria-label="Categories"
        >
          {SLOT_CATEGORIES[tab].map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`truncate rounded-full border px-1 py-1 text-center text-2xs font-semibold ${category === c ? "border-brand-500 bg-brand-500/10 text-brand-300" : "border-neutral-800 text-neutral-400 hover:border-neutral-600"}`}
            >
              {CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {unlocked === null && <p className="mt-3 text-xs text-neutral-600">Checking your games&hellip;</p>}

      {tab === "jersey" && category === "default" && (
        <>
          <p className="mt-3 text-2xs text-neutral-500">Practice jerseys: everyone&rsquo;s, from the start.</p>
          <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {KITS.map((k) => {
              const avatar = pinnyAvatar(k.id);
              return (
                <button
                  key={k.id}
                  className={tile(style.avatar === avatar)}
                  disabled={saving}
                  onClick={() => void wear({ avatar, avatarTier: undefined, uniform: undefined })}
                >
                  <PracticePinny kit={k} className="h-12 w-12" />
                  <span className="w-full truncate text-center text-3xs text-neutral-400">{k.label}</span>
                </button>
              );
            })}
            <Hooks count={emptyHooks("jersey", KITS.length)} />
          </div>
        </>
      )}
      {tab === "jersey" && current && (
        <KitShop
          player={current}
          style={style}
          owned={purchasedCosmetics}
          coins={coins}
          busy={saving || buying}
          onBuy={(item, patch) => void buyAndWear(item, patch)}
          onWear={(patch) => void wear(patch)}
        />
      )}
      {tab === "jersey" && category !== "default" && (
        <>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search players or teams"
            aria-label="Search players or teams"
            className="mt-3 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[16px] text-white placeholder:text-neutral-600 focus:border-brand-500 focus:outline-none"
          />
          <p className="mt-2 text-2xs text-neutral-600">
            {CATEGORY_LABELS[category]}: every team and number a player wore in a season rated{" "}
            {category === "galaxy" ? "99" : category === "diamond" ? "95 to 98" : `${JERSEY_MIN_RATING} to 94`}, each{" "}
            <Icon name="toll" /> {COINS.JERSEY_COSTS[category as JerseyGroup].toLocaleString()}. Win a series with him
            to earn his jerseys.
          </p>
          <div className="mt-2 grid max-h-80 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
            {groupJerseys.map(({ key, player: p }) => {
              const achievementEarned = rewards.jerseys.has(p.id) || current?.id === p.id;
              const item = `jersey:${key}`;
              const purchased = isPurchased(item);
              const owned = achievementEarned && purchased;
              const price = COINS.JERSEY_COSTS[category as JerseyGroup];
              const canBuy = achievementEarned && !purchased && coins >= price;
              const state = stateOf(achievementEarned, purchased);
              const tip =
                tipFor(`jersey:${p.id}`, owned) ||
                (owned ? "" : !achievementEarned ? `Win a series with ${p.name}` : `${price} coins to unlock`);
              return (
                <button
                  key={key}
                  title={tip}
                  className={tile(currentKey === key, state)}
                  disabled={saving || buying || (state === "earned" && !canBuy)}
                  onClick={() => {
                    const avatar = jerseyAvatarValue(p);
                    // The kit worn carries over to another jersey of a team whose kit he owns.
                    const uniform = kitToWear(p.teams[0] ?? "", style.uniform, purchasedCosmetics);
                    if (state === "locked") reveal(item);
                    else if (owned)
                      void wear({ avatar, avatarTier: bestTier("jersey", key, purchasedCosmetics), uniform });
                    else if (canBuy) void buyAndWear(item, { avatar, avatarTier: undefined, uniform });
                  }}
                >
                  <PlayerSilhouette
                    teams={p.teams}
                    season={kitSeason(p)}
                    number={jerseyNumber(p)}
                    name={p.name}
                    className="h-12 w-12"
                    disc
                  />
                  <span className="w-full truncate text-center text-3xs text-neutral-400">
                    {p.name.split(" ").slice(-1)[0]}
                  </span>
                  <span className="-mt-1 w-full truncate text-center text-4xs text-neutral-600">{p.teams[0]}</span>
                  {state !== "owned" && (
                    <TileOverlay
                      state={state}
                      price={price}
                      affordable={canBuy}
                      hint={hintFor(`jersey:${p.id}`) ?? `Win a series with ${p.name}.`}
                      revealed={revealed === item}
                      small
                    />
                  )}
                </button>
              );
            })}
            {/* Blank hooks top up the last row, so the grid stays even (not while searching). */}
            {!query.trim() && <Hooks count={emptyHooks("jersey", groupJerseys.length)} />}
          </div>
        </>
      )}

      {tab === "color" &&
        colorGroups.map((group, g) => (
          <div key={g} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {group.map((id) => {
              const free = isKitKey(id);
              const price = tierOnePrice("color", id) ?? 0;
              const purchased = free || isPurchased(`color:${id}`);
              // Every name color is just bought, Premium ones included.
              const achievementEarned = true;
              const owned = achievementEarned && purchased;
              const canBuy = achievementEarned && !purchased && coins >= price;
              const state = stateOf(achievementEarned, purchased);
              const tip = tipFor(`color:${id}`, owned);
              return (
                <button
                  key={id}
                  title={tip}
                  className={`${tile(style.color === id, state)} items-start px-3 py-2`}
                  disabled={saving || buying || (state === "earned" && !canBuy)}
                  onClick={() => {
                    if (state === "locked") reveal(`color:${id}`);
                    else if (owned) void wear({ color: id, colorTier: bestTier("color", id, purchasedCosmetics) });
                    else if (canBuy) void buyAndWear(`color:${id}`, { color: id, colorTier: undefined });
                  }}
                >
                  <NameText text={displayName} color={id} className="max-w-full truncate text-sm font-bold" />
                  <span className="text-3xs text-neutral-500">{labelOf(NAME_COLORS, id)}</span>
                  {state !== "owned" && (
                    <TileOverlay
                      state={state}
                      price={price}
                      affordable={canBuy}
                      hint={hintFor(`color:${id}`)}
                      revealed={revealed === `color:${id}`}
                    />
                  )}
                </button>
              );
            })}
            <Hooks count={emptyHooks("color", group.length)} />
          </div>
        ))}
      {tab === "ring" &&
        ringGroups.map((group, g) => (
          <Fragment key={g}>
            <div
              className={`mt-3 grid grid-cols-4 gap-2 ${category === "colors" ? "sm:grid-cols-6" : "sm:grid-cols-8"}`}
            >
              {group.map((id) => {
                const free = isKitKey(id);
                const price = tierOnePrice("ring", id) ?? 0;
                const purchased = free || isPurchased(`ring:${id}`);
                // Every ring is just bought, Premium ones included.
                const achievementEarned = true;
                const owned = achievementEarned && purchased;
                const canBuy = achievementEarned && !purchased && coins >= price;
                const state = stateOf(achievementEarned, purchased);
                const tip = tipFor(`ring:${id}`, owned);
                return (
                  <button
                    key={id}
                    title={tip}
                    className={tile(style.ring === id, state)}
                    disabled={saving || buying || (state === "earned" && !canBuy)}
                    onClick={() => {
                      if (state === "locked") reveal(`ring:${id}`);
                      else if (owned) void wear({ ring: id, ringTier: bestTier("ring", id, purchasedCosmetics) });
                      else if (canBuy) void buyAndWear(`ring:${id}`, { ring: id, ringTier: undefined });
                    }}
                  >
                    <Avatar name={displayName} url={preview({ ring: id, ringTier: undefined })} size={44} />
                    <span className="w-full truncate text-center text-3xs text-neutral-500">{labelOf(RINGS, id)}</span>
                    {state !== "owned" && (
                      <TileOverlay
                        state={state}
                        price={price}
                        affordable={canBuy}
                        hint={hintFor(`ring:${id}`)}
                        revealed={revealed === `ring:${id}`}
                        small
                      />
                    )}
                  </button>
                );
              })}
              <Hooks
                count={category === "colors" ? emptyHooks("ringSolid", group.length) : emptyHooks("ring", group.length)}
              />
            </div>
          </Fragment>
        ))}

      {tab === "court" && (
        <CourtShop
          category={category}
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
          category={category}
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
