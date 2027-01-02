"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { TRAILERS } from "@/content/trailers";
import { latestTrailer, shortLink, trailerEmbed, trailerLink } from "@/domain/site/trailers";
import { useHomeNow } from "./HomeSeed";
import Eyebrow from "@/components/kit/Eyebrow";

/**
 * The home page's trailer: the newest mode trailer in YouTube's own player, so a play is a click on YouTube's button
 * and counts as a view there. The player loads lazily, as it scrolls near. Before the first trailer, it says they're
 * coming.
 */
export default function TrailerSlot({ className = "" }: { className?: string }) {
  const homeNow = useHomeNow();
  // The page may be cached from earlier: the browser's clock picks the trailer once it's here.
  const [now, setNow] = useState(homeNow);
  useEffect(() => setNow(new Date()), []);
  const trailer = latestTrailer(TRAILERS, now);
  const short = trailer ? shortLink(trailer, now) : null;

  return (
    <section aria-labelledby="trailer-h" className={`${card} flex min-w-0 flex-col gap-2.5 px-4 py-3 ${className}`}>
      <Eyebrow as="h2" id="trailer-h" className="flex items-baseline justify-between gap-2 text-ink-faint">
        <span className="truncate">
          <Icon name="smart_display" className="mr-1 text-xs text-brand-400" />
          {trailer ? <>New trailer · {trailer.mode}</> : "Mode trailers"}
        </span>
        {trailer && (
          <a
            href={trailerLink(trailer)}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-bold normal-case tracking-normal text-ink-muted transition hover:text-ink"
          >
            YouTube
          </a>
        )}
      </Eyebrow>
      {!trailer ? (
        <div className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-panel-deep px-6 text-center">
          <Icon name="movie" className="text-3xl text-ink-dim" />
          <p className="text-sm font-bold text-ink-body">Coming soon</p>
          <p className="text-xs text-ink-faint">A trailer for every game mode, a new one each day.</p>
        </div>
      ) : (
        <iframe
          key={trailer.youtubeId}
          src={trailerEmbed(trailer)}
          title={`${trailer.mode} trailer`}
          loading="lazy"
          className="aspect-video w-full rounded-xl border-0 bg-black"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      )}
      {trailer && (trailer.href || short) && (
        <div className="flex items-center justify-between gap-3 text-xs font-bold">
          {short ? (
            <a
              href={short}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-ink-muted transition hover:text-ink"
            >
              <Icon name="smart_display" /> Watch the Short
            </a>
          ) : (
            <span />
          )}
          {trailer.href && (
            <Link
              href={trailer.href}
              className="flex items-center gap-1 text-brand-400 transition hover:text-brand-300"
            >
              Play {trailer.mode} <Icon name="arrow_forward" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
