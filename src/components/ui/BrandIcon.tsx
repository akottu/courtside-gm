/**
 * A social site's mark (Instagram, YouTube), drawn simply in the text color, 1em square like Icon. Material Symbols
 * has no brand logos, so these two are drawn here.
 */
export default function BrandIcon({ name, className = "" }: { name: "instagram" | "youtube"; className?: string }) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      aria-hidden
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
    >
      {name === "instagram" ? (
        <g fill="none" stroke="currentColor" strokeWidth="2.2">
          <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.4" />
          <circle cx="12" cy="12" r="4.3" />
          <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" strokeWidth="1.4" />
        </g>
      ) : (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M5.5 4.5h13A4.5 4.5 0 0 1 23 9v6a4.5 4.5 0 0 1-4.5 4.5h-13A4.5 4.5 0 0 1 1 15V9a4.5 4.5 0 0 1 4.5-4.5zM9.8 8.6v6.8l5.9-3.4z"
        />
      )}
    </svg>
  );
}
