"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ThemeSetting from "@/components/profile/ThemeSetting";
import { card } from "@/components/ui";
import { useTheme } from "@/hooks/useTheme";

/**
 * The kit page's light preview: turns light on for this browser only, so the light designs can be checked before the
 * owner opens light to everyone (src/domain/site/theme). With it on, the light or dark switch shows here and on the
 * profile, as it will for players.
 */
export default function ThemePreview() {
  const { preview, setPreview, theme } = useTheme();
  return (
    <section aria-labelledby="kit-theme" className={`${card} flex flex-col gap-3 p-5`}>
      <Eyebrow as="h2" id="kit-theme" className="text-brand-400">
        Light and dark
      </Eyebrow>
      <label className="flex min-h-11 items-center gap-3 text-neutral-300">
        <input
          type="checkbox"
          checked={preview}
          onChange={(e) => setPreview(e.target.checked)}
          className="h-5 w-5 accent-brand-500"
        />
        Light preview in this browser (players see dark until light is approved). Showing {theme}.
      </label>
      <ThemeSetting />
    </section>
  );
}
