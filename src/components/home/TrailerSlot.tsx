"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { TRAILERS } from "@/content/trailers";
import { latestTrailer, shortLink, trailerEmbed, trailerLink, trailerThumb } from "@/domain/site/trailers";
import { useHomeNow } from "./HomeSeed";

/**
 * The home page's trailer: the newest mode trailer on YouTube. It shows the video's picture and loads YouTube's
 * player only when it's played, so the page stays light. Before the first trailer, it says they're coming.
 */
export default function TrailerSlot() {
  const homeNow = useHomeNow();
  // The page may be cached from earlier: the browser's clock picks the trailer once it's here.
  const [now, setNow] = useState(homeNow);
  useEffect(() => setNow(new Date()), []);
  const trailer = latestTrailer(TRAILERS, now);
  const short = trailer ? shortLink(trailer, now) : null;
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [trailer?.youtubeId]);

  return (
    <section aria-labelledby="trailer-h" className={`${card} flex min-w-0 flex-col gap-2.5 px-4 py-3`}>
      <h2
        id="trailer-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">
          <Icon name="smart_display" className="mr-1 text-xs text-brand-400" />
          {trailer ? <>New trailer · {trailer.mode}</> : "Mode trailers"}
        </span>
        {trailer && (
          <a
            href={trailerLink(trailer)}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-bold normal-case tracking-normal text-neutral-400 transition hover:text-white"
          >
            YouTube
          </a>
        )}
      </h2>
      {!trailer ? (
        <div className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-800 bg-neutral-950 px-6 text-center">
          <Icon name="movie" className="text-3xl text-neutral-600" />
          <p className="text-sm font-bold text-neutral-300">Coming soon</p>
          <p className="text-xs text-neutral-500">A trailer for every game mode, a new one each day.</p>
        </div>
      ) : playing ? (
        <iframe
          src={trailerEmbed(trailer)}
          title={`${trailer.mode} trailer`}
          className="aspect-video w-full rounded-xl border-0 bg-black"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play the ${trailer.mode} trailer`}
          className="group relative aspect-video w-full overflow-hidden rounded-xl bg-black"
        >
          {/* YouTube's own thumbnail, straight from its image host: next/image would proxy it through Vercel. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={trailerThumb(trailer)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100"
          />
          <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-3xl text-neutral-950 shadow-lg transition group-hover:scale-105">
            <Icon name="play_arrow" />
          </span>
        </button>
      )}
      {trailer && (trailer.href || short) && (
        <div className="flex items-center justify-between gap-3 text-xs font-bold">
          {short ? (
            <a
              href={short}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-neutral-400 transition hover:text-white"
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
