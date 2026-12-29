import { useId } from "react";
import type { JerseyKit } from "@/domain/progression/jerseyKits";
import JerseySvg from "./JerseySvg";

/**
 * A locker jersey on a page (JerseySvg draws it). `disc`: the jersey stands in a spotlight on a dark floor, its top
 * two thirds in the ring (an avatar's picture).
 */
export default function JerseyArt({
  kit,
  number,
  name,
  disc = false,
  className = "",
  label,
}: {
  kit: JerseyKit;
  /** The number on the front; empty for none (a teammate beside the GM in the showcase). */
  number: string;
  /** The GM's name, for a Premium jersey's arched word. */
  name?: string | null;
  disc?: boolean;
  className?: string;
  /** What the picture is, for screen readers. */
  label?: string;
}) {
  const id = useId().replace(/:/g, "");
  const svg = (
    <JerseySvg
      kit={kit}
      number={number}
      name={name}
      id={id}
      disc={disc}
      label={label}
      className={disc ? "absolute left-1/2 top-[4%] h-[140%] w-[125%] -translate-x-1/2" : className}
    />
  );
  if (!disc) return svg;
  return (
    <span
      className={`relative block overflow-hidden rounded-full ${className}`}
      style={{
        // A spotlight from above: a cone of warm light on a dark floor.
        background:
          "radial-gradient(ellipse 62% 70% at 50% -8%, rgba(255,242,210,.85), rgba(255,236,190,.32) 45%, rgba(255,236,190,.06) 70%, transparent 80%), radial-gradient(circle at 50% 100%, #2b2b2b, #080808 72%)",
        boxShadow: "inset 0 0 0 1px #0a0a0a",
      }}
    >
      {svg}
      {/* The light falling on the jersey's shoulders, fading down it. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(255,246,220,.22), transparent 75%)" }}
      />
    </span>
  );
}
