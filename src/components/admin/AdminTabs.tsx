"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/activity", label: "Recent activity" },
  { href: "/admin/kit", label: "UI kit" },
];

/** Switches between the admin pages. */
export default function AdminTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Admin pages" className="flex gap-5 border-b border-neutral-800">
      {TABS.map((t) => {
        const on = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 pb-2.5 font-tab text-sm font-semibold ${on ? "border-brand-500 text-white" : "border-transparent text-neutral-400 hover:text-white"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
