/**
 * Light and dark: which one a browser shows. Until someone picks, the device's setting decides (System); a switch
 * can pin Light or Dark, and each browser keeps its own choice.
 *
 * Light isn't finished: until the owner approves the light screens, it shows only in a browser that has turned the
 * preview on (the kit page, /admin/kit). Everyone else sees dark, whatever they picked or their device says. Opening
 * light to everyone is `LIGHT_FOR_EVERYONE` below.
 */
export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = "light" | "dark";

/** Until someone picks: whatever the device is set to. */
export const DEFAULT_THEME_CHOICE: ThemeChoice = "system";

export const THEME_LABELS: Record<ThemeChoice, string> = { system: "System", light: "Light", dark: "Dark" };

/** Light for every player, not only the preview: false until the owner approves the light screens. */
export const LIGHT_FOR_EVERYONE = false;

/** The browser-storage keys (the choice, the preview), and the attribute on <html> the stylesheet reads. */
export const THEME_KEY = "cgm:theme";
export const THEME_PREVIEW_KEY = "cgm:theme-preview";
export const THEME_ATTR = "data-theme";
/** The media query for a device set to light. */
export const PREFERS_LIGHT = "(prefers-color-scheme: light)";

/** A stored value as a choice: anything else (nothing stored, an old value) is the default. */
export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  return (THEME_CHOICES as readonly string[]).includes(value ?? "") ? (value as ThemeChoice) : DEFAULT_THEME_CHOICE;
}

/** Whether this browser may show light: everyone once it's open, until then only with the preview on. */
export const lightAllowed = (preview: boolean): boolean => LIGHT_FOR_EVERYONE || preview;

/** The theme a browser shows: its choice (System follows the device), but dark wherever light isn't allowed yet. */
export function resolveTheme(choice: ThemeChoice, deviceLight: boolean, preview: boolean): Theme {
  if (!lightAllowed(preview)) return "dark";
  if (choice === "system") return deviceLight ? "light" : "dark";
  return choice;
}

/**
 * The script that sets <html data-theme> before the page paints, so a light page never flashes dark first (the root
 * layout runs it inline). It follows resolveTheme; if storage or the media query throws, <html> is left alone, which
 * the stylesheet shows as dark.
 */
export const THEME_BOOT = `try{var s=localStorage,p=${JSON.stringify(LIGHT_FOR_EVERYONE)}||s.getItem(${JSON.stringify(THEME_PREVIEW_KEY)})==="1",c=s.getItem(${JSON.stringify(THEME_KEY)}),l=p&&(c==="light"||(c!=="dark"&&matchMedia(${JSON.stringify(PREFERS_LIGHT)}).matches));document.documentElement.setAttribute(${JSON.stringify(THEME_ATTR)},l?"light":"dark")}catch(e){}`;
