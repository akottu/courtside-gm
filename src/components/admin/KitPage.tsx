"use client";

import { PageHeader, PageMain } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import AdminTabs from "./AdminTabs";
import { KIT_PARTS } from "./kitParts";
import KitShowcase from "./KitShowcase";
import ThemePreview from "./ThemePreview";

/**
 * The UI kit page (/admin/kit): every part in src/components/kit in every variant, one card a part, so a change to
 * a part can be checked in one place at 390, 820 and 1280 wide before it lands everywhere (react-standards §12).
 * Admins only.
 */
export default function KitPage() {
  const { user, loading } = useAuth();
  const admin = useIsAdmin(Boolean(user));
  return (
    <PageMain>
      <PageHeader
        title="UI kit"
        subtitle="Every kit part in every variant. A change here lands on every screen that uses the part."
      />
      <AdminTabs />
      {!loading && !user && <p className="text-neutral-400">Sign in with the admin account to see this.</p>}
      {user && admin === false && <p className="text-neutral-400">Not an admin.</p>}
      {admin && (
        <div className="flex flex-col gap-4">
          <ThemePreview />
          <KitShowcase parts={KIT_PARTS} />
        </div>
      )}
    </PageMain>
  );
}
