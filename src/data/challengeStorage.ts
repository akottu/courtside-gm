/**
 * What this browser remembers about "beat my lineup" challenges: the name a guest gave for the boards, and the
 * challenges made here (so a guest opening their own link sees it as theirs). Light conveniences in local storage;
 * when storage is blocked, a guest is "Guest GM" and their own challenge looks like anyone's.
 */
const NAME_KEY = "cgm-guest-name";
const MINE_KEY = "cgm-my-challenges";
/** The most challenge ids kept: the newest ones. */
const MINE_LIMIT = 50;

export function guestName(): string | null {
  try {
    return localStorage.getItem(NAME_KEY);
  } catch {
    return null; // Storage blocked: no name remembered.
  }
}

export function saveGuestName(name: string): void {
  try {
    if (name.trim()) localStorage.setItem(NAME_KEY, name.trim());
    else localStorage.removeItem(NAME_KEY);
  } catch {
    // Storage blocked: the name is used for this visit only.
  }
}

export function madeHere(id: string): boolean {
  return mine().includes(id);
}

export function rememberMade(id: string): void {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify([id, ...mine().filter((x) => x !== id)].slice(0, MINE_LIMIT)));
  } catch {
    // Storage blocked: the challenge still works; it just won't look like this browser's own.
  }
}

function mine(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return []; // Storage blocked or the list unreadable: none remembered.
  }
}
