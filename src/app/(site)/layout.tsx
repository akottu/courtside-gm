import SiteHeader from "@/components/site/SiteHeader";

/**
 * The pages that always show the site header. A route group: "(site)" isn't
 * part of any URL. Draft screens, match and group pages live outside it
 * because they hide the header while a draft is on.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
