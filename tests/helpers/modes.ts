/**
 * Mode unlocks for API tests (src/server/modeUnlocks, src/domain/progression/modeUnlocks).
 * Every mode but Standard is locked for a new account until it plays the mode
 * before it or buys it; making a game in a locked mode is refused. These put
 * a test player in the state a purchase leaves them in.
 */
import { modeItem, modeUnlock, REPLACED_MODES } from "@/domain/progression/modeUnlocks";
import { useLocalStack } from "./localSupabase";

/**
 * Starting state: these modes are open for the account, as buying them on the
 * profile's Modes tab leaves it ("mode:<id>" in profiles.purchased_cosmetics,
 * kept alongside what it already owns). Ids are the Play page's ("group-gauntlet"
 * for The Cut), or a replaced mode's ("open-book": owning it owns its replacement);
 * any other id that isn't on the unlock ladder throws.
 */
export async function openModes(userId: string, ...modeIds: string[]): Promise<void> {
  const replaced = new Set(Object.values(REPLACED_MODES));
  for (const id of modeIds)
    if (!modeUnlock(id) && !replaced.has(id)) throw new Error(`openModes: ${id} isn't a mode on the unlock ladder`);
  const { admin } = useLocalStack();
  const { data, error } = await admin.from("profiles").select("purchased_cosmetics").eq("id", userId).single();
  if (error) throw new Error(`openModes: ${error.message}`);
  const owned = ((data as { purchased_cosmetics: string[] | null }).purchased_cosmetics ?? []).slice();
  for (const id of modeIds) if (!owned.includes(modeItem(id))) owned.push(modeItem(id));
  const write = await admin.from("profiles").update({ purchased_cosmetics: owned }).eq("id", userId);
  if (write.error) throw new Error(`openModes: ${write.error.message}`);
}
