import Icon from "@/components/ui/Icon";
import Link from "next/link";

export default function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="w-full text-center">
      <Link href="/" className="text-xs font-semibold text-neutral-500 transition hover:text-brand-400">
        <Icon name="arrow_back" /> Home
      </Link>
      <h1 className="mt-2 text-3xl font-display font-extrabold tracking-tight text-white">{title}</h1>
      <p className="mt-1 text-sm text-neutral-400">{subtitle}</p>
    </div>
  );
}
