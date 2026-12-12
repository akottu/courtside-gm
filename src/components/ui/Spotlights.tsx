/** A beam: brightest at the top, opening out and fading toward the floor. */
const BEAM = {
  backgroundImage:
    "radial-gradient(ellipse 60% 100% at 50% 0%,rgba(255,255,255,0.55),rgba(255,255,255,0.12) 55%,transparent 80%)",
  clipPath: "polygon(38% 0,62% 0,100% 100%,0 100%)",
  mixBlendMode: "screen",
} as const;

/**
 * Two soft beams of light crossing the nearest positioned parent, one each way,
 * starting and ending off its edges so the loop never shows a jump: tier V of a
 * court or banner (src/domain/progression/cosmeticTiers). White light, so the
 * item keeps its own colors.
 */
export default function Spotlights({ className = "" }: { className?: string }) {
  return (
    <span className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <span className="cosmetic-spotlight absolute inset-y-0 w-[35%]" style={BEAM} />
      <span
        className="cosmetic-spotlight absolute inset-y-0 w-[35%]"
        style={{ ...BEAM, animationDirection: "reverse", animationDelay: "-1.7s", animationDuration: "6.5s" }}
      />
    </span>
  );
}
