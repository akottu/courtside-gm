/**
 * The Courtside GM wordmark: "COURTSIDE" in Bungee with Bungee Inline laid over it in dark grey, so only the inline
 * stripe shows white, then "GM" in solid Bungee, gold and a little smaller. Sized by the font size it's given (the
 * header's, a card's).
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-[0.2em] leading-none ${className}`} aria-label="Courtside GM">
      <span className="inline-grid font-logo uppercase" aria-hidden>
        <span className="[grid-area:1/1] text-white">Courtside</span>
        <span className="font-logo-stripe [grid-area:1/1] text-[#262626]">Courtside</span>
      </span>
      <span className="font-logo-gm text-[0.8em] text-gold" aria-hidden>
        GM
      </span>
    </span>
  );
}
