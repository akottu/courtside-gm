/**
 * The Courtside GM wordmark: "COURTSIDE" in the display face, italic, with "GM" on an amber patch in the varsity
 * jersey block, like a jersey's number. Sized by the font size it's given (the header's, a card's).
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.3em] leading-none ${className}`}>
      <span className="font-display font-extrabold uppercase italic tracking-tight">Courtside</span>
      <span className="rounded-[0.2em] bg-brand-500 px-[0.28em] py-[0.06em] font-jersey text-black">GM</span>
    </span>
  );
}
