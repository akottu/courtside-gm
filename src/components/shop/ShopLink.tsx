import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { shopHref, type ShopTab } from "@/domain/progression/shop";

/** A line pointing to the Shop's tab for what's on this screen ("Buy pools and see how to earn the rest in the Shop"). */
export default function ShopLink({ tab, label }: { tab: ShopTab; label: string }) {
  return (
    <Link
      href={shopHref(tab)}
      className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-accent-line/30 bg-accent-fill/5 px-4 py-2.5 text-sm font-semibold text-accent-soft transition hover:border-accent-line"
    >
      <span>{label}</span>
      <Icon name="chevron_right" />
    </Link>
  );
}
