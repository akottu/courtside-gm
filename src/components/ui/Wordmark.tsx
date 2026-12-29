/**
 * The Courtside GM wordmark: "COURTSIDE" in the display face's black italic, then "GM" in amber in the number face
 * (Oxanium), a little smaller. Sized by the font size it's given (the header's, a card's).
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-[0.2em] leading-none ${className}`}>
      <span className="font-display font-black uppercase italic tracking-tight">Courtside</span>
      <span className="font-mono text-[0.8em] font-extrabold tracking-tight text-brand-500">GM</span>
    </span>
  );
}
