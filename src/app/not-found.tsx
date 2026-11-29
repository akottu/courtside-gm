import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import CenteredMessage from "@/components/ui/CenteredMessage";
import { btnPrimary } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <CenteredMessage
        eyebrow="Out of bounds"
        title="That page doesn't exist"
        action={
          <Link href="/" className={btnPrimary}>
            Back to the game
          </Link>
        }
      >
        The link may be old, or the game it pointed to has ended.
      </CenteredMessage>
    </>
  );
}
