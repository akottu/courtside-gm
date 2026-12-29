/**
 * The Courtside GM wordmark: "COURTSIDE" in white and "GM" in amber, one word in solid Bungee, the same size. Sized
 * by the font size it's given (the header's, a card's).
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-logo uppercase leading-none text-white ${className}`}>
      Courtside<span className="text-gold">GM</span>
    </span>
  );
}
