/** How the Premium sets are bought: one purchase is the set's four pieces. */
export default function PremiumSetNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-2xs text-neutral-500 ${className}`}>
      Each set is a name color, ring, banner and court of the same name. Buy one piece and you own all four, and each
      upgrade raises all four.
    </p>
  );
}
